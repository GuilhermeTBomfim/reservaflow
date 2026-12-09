from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.reservations import policy
from app.reservations.policy import BAHIA, Period
from app.reservations.service import current_policy, occupied_periods
from app.resources.models import Resource, ResourceAvailability


def list_catalog(
    db: Session,
    *,
    search: str,
    category_id: int | None,
    day: date | None,
    start_time: time | None,
    duration_minutes: int | None,
    page: int,
    page_size: int,
) -> tuple[list[Resource], int]:
    query = select(Resource).where(Resource.is_active.is_(True))
    if search:
        query = query.where(Resource.name.icontains(search, autoescape=True))
    if category_id is not None:
        query = query.where(Resource.category_id == category_id)

    offset = (page - 1) * page_size
    ordered = query.order_by(func.lower(Resource.name), Resource.id)
    with db.begin():
        if day is None or start_time is None:
            total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
            return list(db.scalars(ordered.offset(offset).limit(page_size))), total

        try:
            start = datetime.combine(day, start_time, BAHIA).astimezone(UTC)
        except OverflowError:
            return [], 0
        if start <= policy.utc_now():
            return [], 0

        # Shortlist by weekly hours. Apply the shared booking policy and conflicts
        # before counting or taking a page, with one conflict query per batch.
        candidates = ordered.join(ResourceAvailability).where(
            ResourceAvailability.day_of_week == day.weekday(),
            ResourceAvailability.start_time <= start_time,
            ResourceAvailability.end_time > start_time,
        )
        items: list[Resource] = []
        total = 0
        for batch in db.scalars(
            candidates, execution_options={"yield_per": 100}
        ).partitions():
            periods: dict[int, Period] = {}
            for resource in batch:
                duration = timedelta(
                    minutes=duration_minutes or resource.min_booking_minutes
                )
                rules = current_policy(resource)
                window = rules.window_on(day)
                if window is None or duration > window.end_at - start:
                    continue
                period = Period(start, start + duration)
                if rules.allows(period):
                    periods[resource.id] = period
            if not periods:
                continue

            latest_end = max(period.end_at for period in periods.values())
            occupied = occupied_periods(db, list(periods), Period(start, latest_end))
            for resource in batch:
                eligible_period = periods.get(resource.id)
                if eligible_period is None or any(
                    eligible_period.overlaps(block)
                    for block in occupied.get(resource.id, ())
                ):
                    continue
                if offset <= total < offset + page_size:
                    items.append(resource)
                total += 1

        return items, total
