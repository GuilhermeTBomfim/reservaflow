from datetime import date, datetime

from pydantic import BaseModel

from app.reservations.policy import ReservationDisplayStatus


class DashboardMetrics(BaseModel):
    active_resources: int
    today_reservations: int
    upcoming_reservations: int
    active_collaborators: int


class DailyReservations(BaseModel):
    date: date
    count: int


class UpcomingReservation(BaseModel):
    id: int
    resource_name: str
    collaborator_name: str
    start_at: datetime
    end_at: datetime
    display_status: ReservationDisplayStatus


class DashboardResponse(BaseModel):
    metrics: DashboardMetrics
    daily_reservations: list[DailyReservations]
    upcoming: list[UpcomingReservation]


class CollaboratorMetrics(BaseModel):
    upcoming: int
    finished: int
    canceled: int


class CollaboratorReservation(BaseModel):
    id: int
    resource_name: str
    start_at: datetime
    end_at: datetime
    display_status: ReservationDisplayStatus


class CollaboratorDashboardResponse(BaseModel):
    metrics: CollaboratorMetrics
    next_reservation: CollaboratorReservation | None
    recent: list[CollaboratorReservation]
