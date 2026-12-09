import os
from datetime import datetime, time, timedelta

from pydantic import SecretStr, ValidationError
from sqlalchemy import Engine, func, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.auth.bootstrap import MasterConflictError, MasterSettings, ensure_master
from app.auth.passwords import password_hash
from app.categories.models import Category
from app.database import make_engine
from app.reservations import policy
from app.reservations.models import Reservation
from app.reservations.policy import (
    BAHIA,
    BookingPolicy,
    Period,
    ReservationStatus,
    WeeklyWindow,
)
from app.resources.models import Resource, ResourceAvailability
from app.settings import Settings
from app.users.identity import Role
from app.users.models import User

DEMO_DATABASE = "reservaflow_demo"
MASTER_EMAIL = "master@demo.example.org"
ADMIN_EMAIL = "admin@demo.example.org"
COLLABORATOR_EMAILS = tuple(
    f"colaborador{number:02}@demo.example.org" for number in range(1, 11)
)
RESOURCE_GROUPS = (
    ("Salas", "Sala", 6, 8),
    ("Auditórios", "Auditório", 2, 40),
    ("Notebooks", "Notebook", 5, 1),
    ("Projetores", "Projetor", 4, 1),
    ("Veículos", "Veículo", 3, 5),
)
WINDOWS = tuple(WeeklyWindow(day, time(8), time(18)) for day in range(7))
BOOKING_POLICY = BookingPolicy.from_minutes(30, 120, 30, WINDOWS)


class DemoSeedConflict(Exception):
    pass


def demo_master(password: SecretStr) -> MasterSettings:
    return MasterSettings(
        name="Master", last_name="Demonstração", email=MASTER_EMAIL, password=password
    )


def require_demo_target(settings: Settings) -> None:
    if settings.db_name != DEMO_DATABASE or settings.db_host != "postgres":
        raise DemoSeedConflict(
            "Use um projeto Compose local com o banco exclusivo reservaflow_demo."
        )


def verify_existing_demo(db: Session, anchor: datetime) -> None:
    category_ids = select(Category.id).where(Category.created_at == anchor)
    resource_ids = select(Resource.id).where(Resource.created_at == anchor)
    demo_user_ids = select(User.id).where(
        User.created_at == anchor, User.role != Role.MASTER
    )
    reservations = select(Reservation.id).where(
        Reservation.resource_id.in_(resource_ids),
        Reservation.user_id.in_(demo_user_ids),
        Reservation.created_by.in_(demo_user_ids),
    )
    if not (
        db.scalar(select(func.count()).select_from(category_ids.subquery())) == 5
        and db.scalar(select(func.count()).select_from(resource_ids.subquery())) == 20
        and db.scalar(select(func.count()).select_from(demo_user_ids.subquery())) == 11
        and (db.scalar(select(func.count()).select_from(reservations.subquery())) or 0)
        >= 70
    ):
        raise DemoSeedConflict(
            "O banco contém registros de outro conjunto ou uma carga incompleta."
        )

    category_names = [f"demo · {group.lower()}" for group, _, _, _ in RESOURCE_GROUPS]
    resource_names = [
        f"demo · {name.lower()} {number:02}"
        for _, name, count, _ in RESOURCE_GROUPS
        for number in range(1, count + 1)
    ]
    external_identifiers = (
        select(User.id).where(
            User.email.in_((ADMIN_EMAIL, *COLLABORATOR_EMAILS)),
            User.created_at != anchor,
        ),
        select(Category.id).where(
            func.lower(Category.name).in_(category_names), Category.created_at != anchor
        ),
        select(Resource.id).where(
            func.lower(Resource.name).in_(resource_names), Resource.created_at != anchor
        ),
    )
    if any(db.scalar(query.limit(1)) is not None for query in external_identifiers):
        raise DemoSeedConflict(
            "Um identificador demo pertence a um registro fora da carga."
        )


def populate_demo(db: Session, anchor: datetime, password: SecretStr) -> None:
    def demo_user(name: str, email: str, role: Role) -> User:
        return User(
            name=name,
            last_name="Demonstração",
            email=email,
            password_hash=password_hash.hash(password.get_secret_value()),
            role=role,
            created_at=anchor,
        )

    admin = demo_user("Admin", ADMIN_EMAIL, Role.ADMIN)
    collaborators = [
        demo_user(f"Colaborador {number:02}", email, Role.COLLABORATOR)
        for number, email in enumerate(COLLABORATOR_EMAILS, 1)
    ]
    categories = [
        Category(name=f"Demo · {group}", created_at=anchor)
        for group, _, _, _ in RESOURCE_GROUPS
    ]
    db.add_all([admin, *collaborators, *categories])
    db.flush()
    resources = [
        Resource(
            category_id=category.id,
            name=f"Demo · {name} {number:02}",
            location=f"Unidade Demo · Setor {sector}",
            capacity=capacity,
            image_url="",
            min_booking_minutes=30,
            max_booking_minutes=120,
            slot_interval_minutes=30,
            created_at=anchor,
            availability=[
                ResourceAvailability(
                    day_of_week=window.day_of_week,
                    start_time=window.start_time,
                    end_time=window.end_time,
                )
                for window in WINDOWS
            ],
        )
        for sector, (category, (_, name, count, capacity)) in enumerate(
            zip(categories, RESOURCE_GROUPS, strict=True), 1
        )
        for number in range(1, count + 1)
    ]
    db.add_all(resources)
    db.flush()

    base_day = anchor.astimezone(BAHIA).date()
    for index, resource in enumerate(resources):
        person = collaborators[index % len(collaborators)]
        offset = index % 7
        plans = [
            (-1 - offset, 2, ReservationStatus.FINISHED, "Uso recente"),
            (-8 - offset, 4, ReservationStatus.FINISHED, "Uso histórico"),
            (1 + offset, 6, ReservationStatus.RESERVED, "Uso agendado"),
        ]
        if index < 10:
            plans.append((-1 - offset, 12, ReservationStatus.CANCELED, "Uso cancelado"))

        for days, slot, status, purpose in plans:
            day = base_day + timedelta(days=days)
            window = BOOKING_POLICY.window_on(day)
            assert window is not None
            start = window.start_at + slot * BOOKING_POLICY.interval
            period = Period(start, start + BOOKING_POLICY.minimum)
            assert BOOKING_POLICY.allows(period)
            canceled = status == ReservationStatus.CANCELED
            created_at = min(anchor, period.start_at - timedelta(days=2))
            canceled_at = period.start_at - timedelta(days=1) if canceled else None
            db.add(
                Reservation(
                    user_id=person.id,
                    resource_id=resource.id,
                    created_by=admin.id,
                    start_at=period.start_at,
                    end_at=period.end_at,
                    purpose=purpose,
                    status=status,
                    canceled_at=canceled_at,
                    canceled_by=admin.id if canceled else None,
                    created_at=created_at,
                    updated_at=(
                        period.end_at
                        if status == ReservationStatus.FINISHED
                        else canceled_at or created_at
                    ),
                )
            )


def seed_demo(engine: Engine, master_config: MasterSettings) -> bool:
    with Session(engine) as db, db.begin():
        # Serializa a primeira carga e impede escritas entre a inspeção e o seed.
        db.execute(
            text(
                "LOCK TABLE users, categories, resources, reservations IN SHARE ROW EXCLUSIVE MODE"
            )
        )
        master_email = db.scalar(select(User.email).where(User.role == Role.MASTER))
        if master_email is not None and master_email != master_config.email:
            raise DemoSeedConflict("O master existente pertence a outro conjunto.")
        anchor = db.scalar(select(func.min(Category.created_at)))
        if anchor is not None:
            if master_email is None:
                raise DemoSeedConflict(
                    "A carga existente não tem o master de demonstração."
                )
            verify_existing_demo(db, anchor)
            return False
        if (
            db.scalar(select(User.id).where(User.role != Role.MASTER).limit(1))
            is not None
        ):
            raise DemoSeedConflict("O banco já contém contas fora do conjunto demo.")

        if master_email is None:
            ensure_master(db.connection(), master_config)
        populate_demo(db, policy.utc_now(), master_config.password)
        return True


def main() -> int:
    try:
        require_demo_target(Settings())
        seed_password = SecretStr(os.environ.get("RESERVAFLOW_DEMO_PASSWORD", ""))
        master_config = demo_master(seed_password)
        engine = make_engine()
        try:
            created = seed_demo(engine, master_config)
        finally:
            engine.dispose()
    except ValidationError:
        print(
            "Configuração inválida. Defina RESERVAFLOW_DEMO_PASSWORD com pelo menos 8 caracteres."
        )
        return 1
    except (DemoSeedConflict, MasterConflictError) as error:
        print(str(error))
        return 1
    except SQLAlchemyError:
        print(
            "Falha no banco de demonstração. Confira a conexão e execute make migrate."
        )
        return 1

    print(
        "Carga de demonstração criada."
        if created
        else "Carga de demonstração existente preservada."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
