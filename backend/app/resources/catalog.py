from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.reservations import policy
from app.reservations.policy import BAHIA, BookingPolicy, Period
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
        if day is None:
            total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
            return list(db.scalars(ordered.offset(offset).limit(page_size))), total

        now = policy.utc_now()
        if day < now.astimezone(BAHIA).date():
            return [], 0

        # Apply booking policy and conflicts before counting or taking a page.
        candidates = ordered.join(ResourceAvailability).where(
            ResourceAvailability.day_of_week == day.weekday()
        )
        start = None
        if start_time is not None:
            try:
                start = datetime.combine(day, start_time, BAHIA).astimezone(UTC)
            except OverflowError:
                return [], 0
            if start <= now:
                return [], 0
            candidates = candidates.where(
                ResourceAvailability.start_time <= start_time,
                ResourceAvailability.end_time > start_time,
            )

        items: list[Resource] = []
        total = 0
        for batch in db.scalars(
            candidates, execution_options={"yield_per": 100}
        ).partitions():
            eligible: dict[int, tuple[BookingPolicy, Period, timedelta]] = {}
            for resource in batch:
                duration = timedelta(
                    minutes=duration_minutes or resource.min_booking_minutes
                )
                rules = current_policy(resource)
                window = rules.window_on(day)
                if (
                    window is None
                    or window.end_at <= now
                    or duration > window.duration
                    or not rules.allows_duration(duration)
                ):
                    continue
                period = window
                if start is not None:
                    if duration > window.end_at - start:
                        continue
                    period = Period(start, start + duration)
                    if not rules.allows(period):
                        continue
                eligible[resource.id] = (rules, period, duration)
            if not eligible:
                continue

            first_start = min(period.start_at for _, period, _ in eligible.values())
            latest_end = max(period.end_at for _, period, _ in eligible.values())
            occupied = occupied_periods(
                db, list(eligible), Period(max(now, first_start), latest_end)
            )
            for resource in batch:
                option = eligible.get(resource.id)
                if option is None:
                    continue
                rules, period, duration = option
                conflicts = occupied.get(resource.id, ())
                if start is None:
                    available = next(
                        rules.slots(period, duration, now, conflicts), None
                    )
                    if available is None:
                        continue
                elif any(period.overlaps(block) for block in conflicts):
                    continue
                if offset <= total < offset + page_size:
                    items.append(resource)
                total += 1

        return items, total
