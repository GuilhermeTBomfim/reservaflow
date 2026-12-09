from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from secrets import token_hex

import pytest
from alembic.config import Config
from pydantic import SecretStr
from sqlalchemy import Engine, select
from sqlalchemy.orm import Session

from app import demo_seed
from app.auth.bootstrap import bootstrap_master
from app.auth.passwords import password_hash
from app.categories.models import Category
from app.reservations import policy
from app.reservations.models import Reservation
from app.reservations.policy import (
    BAHIA,
    BookingPolicy,
    ReservationStatus,
    WeeklyWindow,
)
from app.resources.models import Resource, ResourceAvailability
from app.users.identity import Role
from app.users.models import User

FIRST_RUN = datetime(2030, 1, 5, 23, 59, tzinfo=BAHIA)


def snapshot(engine: Engine) -> dict[str, list[tuple[object, ...]]]:
    with engine.connect() as connection:
        return {
            model.__tablename__: [
                tuple(row)
                for row in connection.execute(
                    model.__table__.select().order_by(model.id)
                )
            ]
            for model in (User, Category, Resource, ResourceAvailability, Reservation)
        }


@pytest.mark.parametrize("bootstrap_first", [False, True])
def test_demo_seed_is_atomic_and_idempotent_across_midnight(
    identity_db: tuple[Engine, Config],
    monkeypatch: pytest.MonkeyPatch,
    bootstrap_first: bool,
) -> None:
    engine, _ = identity_db
    initial = demo_seed.demo_master(SecretStr(token_hex(16)))
    bootstrap_credentials = demo_seed.demo_master(SecretStr(token_hex(16)))
    monkeypatch.setattr(policy, "utc_now", lambda: FIRST_RUN)
    if bootstrap_first:
        assert bootstrap_master(engine, bootstrap_credentials)

    with ThreadPoolExecutor(max_workers=2) as pool:
        pending = [pool.submit(demo_seed.seed_demo, engine, initial) for _ in range(2)]
        assert sorted(attempt.result() for attempt in pending) == [False, True]
    with Session(engine) as db:
        users = db.scalars(select(User)).all()
        assert Counter(user.role for user in users) == {
            Role.MASTER: 1,
            Role.ADMIN: 1,
            Role.COLLABORATOR: 10,
        }
        for user in users:
            assert user.email.endswith("@demo.example.org")
            credentials = (
                bootstrap_credentials
                if bootstrap_first and user.role == Role.MASTER
                else initial
            )
            assert password_hash.verify(
                credentials.password.get_secret_value(), user.password_hash
            )
        categories = db.scalars(select(Category)).all()
        assert len(categories) == 5
        assert {category.created_at for category in categories} == {FIRST_RUN}
        resources = db.scalars(select(Resource)).all()
        assert len(resources) == 20
        resource_policies = {
            resource.id: BookingPolicy.from_minutes(
                resource.min_booking_minutes,
                resource.max_booking_minutes,
                resource.slot_interval_minutes,
                (
                    WeeklyWindow(window.day_of_week, window.start_time, window.end_time)
                    for window in resource.availability
                ),
            )
            for resource in resources
        }
        rows = db.scalars(select(Reservation)).all()
        assert Counter(row.status for row in rows) == {
            ReservationStatus.FINISHED: 40,
            ReservationStatus.RESERVED: 20,
            ReservationStatus.CANCELED: 10,
        }
        for row in rows:
            assert resource_policies[row.resource_id].allows(row.period)
            if row.status == ReservationStatus.RESERVED:
                assert row.start_at > FIRST_RUN
            else:
                assert row.end_at < FIRST_RUN
            if row.status == ReservationStatus.CANCELED:
                assert row.canceled_at is not None and row.canceled_at < row.start_at

    before = snapshot(engine)
    monkeypatch.setattr(policy, "utc_now", lambda: FIRST_RUN + timedelta(days=1))
    assert not demo_seed.seed_demo(engine, bootstrap_credentials)
    assert not bootstrap_master(engine, bootstrap_credentials)
    assert snapshot(engine) == before

    if not bootstrap_first:
        with Session(engine) as db, db.begin():
            existing = db.scalars(select(Resource).order_by(Resource.id)).first()
            assert existing is not None
            db.add(
                Resource(
                    category_id=existing.category_id,
                    name=existing.name.lower(),
                    location="Outro setor",
                    capacity=1,
                    image_url="",
                    min_booking_minutes=30,
                    max_booking_minutes=60,
                    slot_interval_minutes=30,
                    created_at=FIRST_RUN + timedelta(days=1),
                )
            )
        before = snapshot(engine)
        with pytest.raises(demo_seed.DemoSeedConflict, match="identificador demo"):
            demo_seed.seed_demo(engine, initial)
        assert snapshot(engine) == before


def test_demo_seed_rejects_external_identifiers_without_writes(
    identity_db: tuple[Engine, Config],
) -> None:
    engine, _ = identity_db
    with Session(engine) as db, db.begin():
        db.add(
            User(
                name="Cadastro",
                last_name="Existente",
                email=demo_seed.ADMIN_EMAIL,
                password_hash="unused",
                role=Role.COLLABORATOR,
            )
        )
    before = snapshot(engine)
    config = demo_seed.demo_master(SecretStr(token_hex(16)))
    with pytest.raises(demo_seed.DemoSeedConflict, match="contas fora"):
        demo_seed.seed_demo(engine, config)
    assert snapshot(engine) == before


def test_demo_seed_rolls_back_master_and_data_after_late_failure(
    identity_db: tuple[Engine, Config], monkeypatch: pytest.MonkeyPatch
) -> None:
    engine, _ = identity_db
    config = demo_seed.demo_master(SecretStr(token_hex(16)))
    populate = demo_seed.populate_demo

    def fail_after_insert(db: Session, anchor: datetime, password: SecretStr) -> None:
        populate(db, anchor, password)
        db.flush()
        raise RuntimeError("Falha de teste após inserir os dados.")

    before = snapshot(engine)
    with monkeypatch.context() as patch:
        patch.setattr(demo_seed, "populate_demo", fail_after_insert)
        with pytest.raises(RuntimeError, match="Falha de teste"):
            demo_seed.seed_demo(engine, config)
    assert snapshot(engine) == before
    assert demo_seed.seed_demo(engine, config)


@pytest.mark.parametrize(
    ("host", "name"),
    [("postgres", "reservaflow"), ("db.example.org", "reservaflow_demo")],
)
def test_cli_rejects_regular_or_remote_databases(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    host: str,
    name: str,
) -> None:
    monkeypatch.setenv("RESERVAFLOW_DB_HOST", host)
    monkeypatch.setenv("RESERVAFLOW_DB_NAME", name)
    monkeypatch.setenv("RESERVAFLOW_DB_USER", "test")
    monkeypatch.setenv("RESERVAFLOW_DB_PASSWORD", token_hex(16))

    def unexpected_connection() -> Engine:
        pytest.fail("O CLI tentou conectar fora do banco demo.")

    monkeypatch.setattr(demo_seed, "make_engine", unexpected_connection)
    assert demo_seed.main() == 1
    assert "projeto Compose local" in capsys.readouterr().out
