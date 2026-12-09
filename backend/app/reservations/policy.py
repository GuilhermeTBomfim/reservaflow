from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from enum import StrEnum
from zoneinfo import ZoneInfo

BAHIA = ZoneInfo("America/Bahia")
ZERO = timedelta(0)


class ReservationStatus(StrEnum):
    RESERVED = "reserved"
    CANCELED = "canceled"
    FINISHED = "finished"


class ReservationDisplayStatus(StrEnum):
    RESERVED = "reserved"
    IN_PROGRESS = "in_progress"
    CANCELED = "canceled"
    FINISHED = "finished"


@dataclass(frozen=True)
class WeeklyWindow:
    day_of_week: int
    start_time: time
    end_time: time


@dataclass(frozen=True)
class Period:
    start_at: datetime
    end_at: datetime

    @property
    def duration(self) -> timedelta:
        return self.end_at.astimezone(UTC) - self.start_at.astimezone(UTC)

    def overlaps(self, other: "Period") -> bool:
        return self.start_at < other.end_at and other.start_at < self.end_at


@dataclass(frozen=True)
class BookingPolicy:
    minimum: timedelta
    maximum: timedelta
    interval: timedelta
    windows: tuple[WeeklyWindow, ...]

    @classmethod
    def from_minutes(
        cls, minimum: int, maximum: int, interval: int, windows: Iterable[WeeklyWindow]
    ) -> "BookingPolicy":
        return cls(
            timedelta(minutes=minimum),
            timedelta(minutes=maximum),
            timedelta(minutes=interval),
            tuple(windows),
        )

    def window_on(self, day: date) -> Period | None:
        for window in self.windows:
            if window.day_of_week == day.weekday():
                try:
                    return Period(
                        datetime.combine(day, window.start_time, BAHIA).astimezone(UTC),
                        datetime.combine(day, window.end_time, BAHIA).astimezone(UTC),
                    )
                except OverflowError:
                    return None
        return None

    def allows_duration(self, duration: timedelta) -> bool:
        return (
            duration > ZERO
            and self.minimum <= duration <= self.maximum
            and self.interval > ZERO
            and duration % self.interval == ZERO
        )

    def allows(self, period: Period) -> bool:
        if not self.allows_duration(period.duration):
            return False
        try:
            day = period.start_at.astimezone(BAHIA).date()
        except OverflowError:
            return False
        window = self.window_on(day)
        return (
            window is not None
            and window.start_at <= period.start_at
            and period.end_at <= window.end_at
            and (period.start_at - window.start_at) % self.interval == ZERO
        )

    def slots(
        self,
        window: Period,
        duration: timedelta,
        now: datetime,
        occupied: Iterable[Period],
    ) -> Iterator[Period]:
        if not self.allows_duration(duration) or duration > window.duration:
            return
        blocks = tuple(occupied)
        latest = window.end_at - duration
        for step in range((latest - window.start_at) // self.interval + 1):
            start = window.start_at + self.interval * step
            if start > now:
                slot = Period(start, start + duration)
                if not any(slot.overlaps(block) for block in blocks):
                    yield slot


def utc_now() -> datetime:
    return datetime.now(UTC)


def display_status(
    status: ReservationStatus, period: Period, now: datetime
) -> ReservationDisplayStatus:
    if status == ReservationStatus.CANCELED:
        return ReservationDisplayStatus.CANCELED
    if status == ReservationStatus.FINISHED or now >= period.end_at:
        return ReservationDisplayStatus.FINISHED
    if now >= period.start_at:
        return ReservationDisplayStatus.IN_PROGRESS
    return ReservationDisplayStatus.RESERVED
