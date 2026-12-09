from collections import defaultdict
from collections.abc import Sequence
from datetime import date, timedelta

from sqlalchemy import exists, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.reservations import policy
from app.reservations.models import Reservation
from app.reservations.policy import (
    BookingPolicy,
    Period,
    ReservationStatus,
    WeeklyWindow,
)
from app.resources.models import Resource
from app.users.identity import Role
from app.users.models import User

BLOCKING_STATUSES = (ReservationStatus.RESERVED, ReservationStatus.FINISHED)


class ReservationNotFound(Exception):
    pass


class ReservableResourceNotFound(Exception):
    pass


class CollaboratorNotFound(Exception):
    pass


class BookingPolicyViolation(Exception):
    pass


class ReservationOverlap(Exception):
    pass


class CancellationClosed(Exception):
    pass


class ResourceHasFutureReservations(Exception):
    pass


class ResourceHasOpenReservations(Exception):
    pass


def current_policy(resource: Resource) -> BookingPolicy:
    return BookingPolicy.from_minutes(
        resource.min_booking_minutes,
        resource.max_booking_minutes,
        resource.slot_interval_minutes,
        (
            WeeklyWindow(window.day_of_week, window.start_time, window.end_time)
            for window in resource.availability
        ),
    )


def occupied_periods(
    db: Session, resource_ids: Sequence[int], period: Period
) -> dict[int, list[Period]]:
    rows = db.execute(
        select(Reservation.resource_id, Reservation.start_at, Reservation.end_at).where(
            Reservation.resource_id.in_(resource_ids),
            Reservation.status.in_(BLOCKING_STATUSES),
            Reservation.start_at < period.end_at,
            Reservation.end_at > period.start_at,
        )
    )
    occupied: dict[int, list[Period]] = defaultdict(list)
    for resource_id, start, end in rows:
        occupied[resource_id].append(Period(start, end))
    return occupied


def available_slots(
    db: Session, resource_id: int, day: date, duration_minutes: int
) -> list[Period]:
    duration = timedelta(minutes=duration_minutes)
    with db.begin():
        resource = db.scalar(
            select(Resource).where(
                Resource.id == resource_id, Resource.is_active.is_(True)
            )
        )
        if resource is None:
            raise ReservableResourceNotFound

        rules = current_policy(resource)
        if not rules.allows_duration(duration):
            raise BookingPolicyViolation(
                "A duração deve respeitar a política do recurso."
            )

        window = rules.window_on(day)
        now = policy.utc_now()
        if window is None or window.end_at <= now or duration > window.duration:
            return []
        occupied = occupied_periods(db, [resource_id], window)
        return list(rules.slots(window, duration, now, occupied.get(resource_id, ())))


def create_reservation(
    db: Session,
    *,
    actor_id: int,
    user_id: int,
    resource_id: int,
    period: Period,
    purpose: str,
) -> tuple[Reservation, str]:
    try:
        with db.begin():
            # Resource updates share this lock. Collaborator deactivation takes the user lock.
            resource = db.scalar(
                select(Resource)
                .where(Resource.id == resource_id, Resource.is_active.is_(True))
                .with_for_update()
            )
            if resource is None:
                raise ReservableResourceNotFound
            collaborator = db.scalar(
                select(User.id)
                .where(
                    User.id == user_id,
                    User.role == Role.COLLABORATOR,
                    User.is_active.is_(True),
                )
                .with_for_update()
            )
            if collaborator is None:
                raise CollaboratorNotFound
            if period.start_at <= policy.utc_now():
                raise BookingPolicyViolation("Escolha um horário futuro.")
            if not current_policy(resource).allows(period):
                raise BookingPolicyViolation(
                    "O período deve respeitar a duração, o intervalo e a janela do recurso."
                )

            reservation = Reservation(
                user_id=user_id,
                resource_id=resource_id,
                created_by=actor_id,
                start_at=period.start_at,
                end_at=period.end_at,
                purpose=purpose,
                status=ReservationStatus.RESERVED,
            )
            db.add(reservation)
    except IntegrityError as error:
        diagnostic = getattr(error.orig, "diag", None)
        if (
            getattr(error.orig, "sqlstate", None) == "23P01"
            and getattr(diagnostic, "constraint_name", None)
            == "ex_reservations_resource_period"
        ):
            raise ReservationOverlap from None
        raise
    return reservation, resource.name


def list_reservations(
    db: Session, user_id: int, *, page: int, page_size: int
) -> tuple[list[tuple[Reservation, str]], int]:
    with db.begin():
        if (
            db.scalar(
                select(User.id).where(
                    User.id == user_id, User.role == Role.COLLABORATOR
                )
            )
            is None
        ):
            raise CollaboratorNotFound
        total = db.scalar(
            select(func.count())
            .select_from(Reservation)
            .where(Reservation.user_id == user_id)
        )
        rows = db.execute(
            select(Reservation, Resource.name)
            .join(Resource, Resource.id == Reservation.resource_id)
            .where(Reservation.user_id == user_id)
            .order_by(Reservation.start_at.desc(), Reservation.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).tuples()
        return list(rows), total or 0


def cancel_reservation(
    db: Session, reservation_id: int, actor_id: int
) -> tuple[Reservation, str]:
    with db.begin():
        # Always lock the resource before the reservation for writes about its schedule.
        resource_name = db.scalar(
            select(Resource.name)
            .join(Reservation, Reservation.resource_id == Resource.id)
            .where(Reservation.id == reservation_id)
            .with_for_update(of=Resource)
        )
        if resource_name is None:
            raise ReservationNotFound
        reservation = db.get(Reservation, reservation_id, with_for_update=True)
        if reservation is None:
            raise ReservationNotFound
        if reservation.status != ReservationStatus.CANCELED:
            now = policy.utc_now()
            if (
                reservation.status != ReservationStatus.RESERVED
                or reservation.start_at <= now
            ):
                raise CancellationClosed
            reservation.status = ReservationStatus.CANCELED
            reservation.canceled_at = now
            reservation.canceled_by = actor_id
            reservation.updated_at = now
    return reservation, resource_name


def ensure_future_reservations_fit(
    db: Session, resource_id: int, rules: BookingPolicy
) -> None:
    """Check a proposed policy while the resource row remains locked."""
    periods = db.execute(
        select(Reservation.start_at, Reservation.end_at).where(
            Reservation.resource_id == resource_id,
            Reservation.status.in_(BLOCKING_STATUSES),
            Reservation.start_at > policy.utc_now(),
        )
    )
    if any(not rules.allows(Period(start, end)) for start, end in periods):
        raise ResourceHasFutureReservations


def ensure_resource_can_deactivate(db: Session, resource_id: int) -> None:
    """Check future and ongoing reservations while the resource row remains locked."""
    if db.scalar(
        select(
            exists().where(
                Reservation.resource_id == resource_id,
                Reservation.status.in_(BLOCKING_STATUSES),
                Reservation.end_at > policy.utc_now(),
            )
        )
    ):
        raise ResourceHasOpenReservations
