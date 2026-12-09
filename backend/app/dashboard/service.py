from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Date, and_, cast, func, or_, select
from sqlalchemy.orm import Session

from app.dashboard.schemas import (
    CollaboratorDashboardResponse,
    CollaboratorMetrics,
    CollaboratorReservation,
    DailyReservations,
    DashboardMetrics,
    DashboardResponse,
    UpcomingReservation,
)
from app.reservations import policy
from app.reservations.models import Reservation
from app.reservations.policy import BAHIA, ReservationStatus
from app.resources.models import Resource
from app.users.identity import Role
from app.users.models import User

UPCOMING_LIMIT = 10


def local_midnight(day: date) -> datetime:
    return datetime.combine(day, time.min, BAHIA).astimezone(UTC)


def admin_dashboard(db: Session) -> DashboardResponse:
    now = policy.utc_now()
    today = now.astimezone(BAHIA).date()
    first_day = today - timedelta(days=6)
    tomorrow = local_midnight(today + timedelta(days=1))
    non_canceled = Reservation.status != ReservationStatus.CANCELED
    upcoming = (non_canceled, Reservation.start_at > now)
    calendar_day = cast(func.timezone(BAHIA.key, Reservation.start_at), Date)

    with db.begin():
        # Keep the indicators, history and upcoming appointments on the same snapshot.
        db.connection(execution_options={"isolation_level": "REPEATABLE READ"})
        metrics = (
            db.execute(
                select(
                    select(func.count())
                    .select_from(Resource)
                    .where(Resource.is_active.is_(True))
                    .scalar_subquery()
                    .label("active_resources"),
                    select(func.count())
                    .select_from(Reservation)
                    .where(
                        non_canceled,
                        Reservation.start_at >= local_midnight(today),
                        Reservation.start_at < tomorrow,
                    )
                    .scalar_subquery()
                    .label("today_reservations"),
                    select(func.count())
                    .select_from(Reservation)
                    .where(*upcoming)
                    .scalar_subquery()
                    .label("upcoming_reservations"),
                    select(func.count())
                    .select_from(User)
                    .where(User.is_active.is_(True), User.role == Role.COLLABORATOR)
                    .scalar_subquery()
                    .label("active_collaborators"),
                )
            )
            .mappings()
            .one()
        )

        totals = dict(
            db.execute(
                select(calendar_day, func.count())
                .where(
                    non_canceled,
                    Reservation.start_at >= local_midnight(first_day),
                    Reservation.start_at < tomorrow,
                )
                .group_by(calendar_day)
            )
            .tuples()
            .all()
        )
        rows = db.execute(
            select(Reservation, Resource.name, User.name, User.last_name)
            .select_from(Reservation)
            .join(Resource, Resource.id == Reservation.resource_id)
            .join(User, User.id == Reservation.user_id)
            .where(*upcoming)
            .order_by(Reservation.start_at, Reservation.id)
            .limit(UPCOMING_LIMIT)
        ).tuples()

        reservations = [
            UpcomingReservation(
                id=row.id,
                resource_name=resource_name,
                collaborator_name=f"{first_name} {last_name}",
                start_at=row.start_at.astimezone(UTC),
                end_at=row.end_at.astimezone(UTC),
                display_status=policy.display_status(row.status, row.period, now),
            )
            for row, resource_name, first_name, last_name in rows
        ]

    days = (first_day + timedelta(days=offset) for offset in range(7))
    return DashboardResponse(
        metrics=DashboardMetrics.model_validate(metrics),
        daily_reservations=[
            DailyReservations(date=day, count=totals.get(day, 0)) for day in days
        ],
        upcoming=reservations,
    )


def collaborator_dashboard(db: Session, user_id: int) -> CollaboratorDashboardResponse:
    now = policy.utc_now()
    upcoming = and_(
        Reservation.status == ReservationStatus.RESERVED, Reservation.start_at > now
    )
    canceled = Reservation.status == ReservationStatus.CANCELED
    finished = and_(
        ~canceled,
        or_(
            Reservation.status == ReservationStatus.FINISHED, Reservation.end_at <= now
        ),
    )
    own_reservations = (
        select(Reservation, Resource.name)
        .join(Resource, Resource.id == Reservation.resource_id)
        .where(Reservation.user_id == user_id)
    )

    def summarize(record: Reservation, name: str) -> CollaboratorReservation:
        return CollaboratorReservation(
            id=record.id,
            resource_name=name,
            start_at=record.start_at.astimezone(UTC),
            end_at=record.end_at.astimezone(UTC),
            display_status=policy.display_status(record.status, record.period, now),
        )

    with db.begin():
        db.connection(execution_options={"isolation_level": "REPEATABLE READ"})
        metrics = (
            db.execute(
                select(
                    func.count().filter(upcoming).label("upcoming"),
                    func.count().filter(finished).label("finished"),
                    func.count().filter(canceled).label("canceled"),
                )
                .select_from(Reservation)
                .where(Reservation.user_id == user_id)
            )
            .mappings()
            .one()
        )
        next_row = (
            db.execute(
                own_reservations.where(upcoming)
                .order_by(Reservation.start_at, Reservation.id)
                .limit(1)
            )
            .tuples()
            .one_or_none()
        )
        recent = db.execute(
            own_reservations.where(~upcoming)
            .order_by(
                func.coalesce(Reservation.canceled_at, Reservation.start_at).desc(),
                Reservation.id.desc(),
            )
            .limit(5)
        ).tuples()
        return CollaboratorDashboardResponse(
            metrics=CollaboratorMetrics.model_validate(metrics),
            next_reservation=summarize(*next_row) if next_row else None,
            recent=[summarize(row, name) for row, name in recent],
        )
