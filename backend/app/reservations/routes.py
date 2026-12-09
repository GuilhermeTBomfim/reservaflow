from datetime import UTC, date, datetime
from typing import Annotated, Self

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.auth.dependencies import CurrentUser, Database, require_roles
from app.reservations import policy
from app.reservations.errors import (
    CollaboratorNotFound,
    ReservableResourceNotFound,
    ReservationNotFound,
    ReservationOverlap,
)
from app.reservations.models import Reservation
from app.reservations.policy import Period, ReservationDisplayStatus, ReservationStatus
from app.reservations.service import (
    BookingPolicyViolation,
    CancellationClosed,
    available_slots,
    cancel_reservation,
    create_reservation,
    list_reservations,
)
from app.users.identity import Role

MAX_INT = 2_147_483_647
BodyId = Annotated[int, Field(strict=True, ge=1, le=MAX_INT)]
QueryId = Annotated[int, Query(ge=1, le=MAX_INT)]
ReservationId = Annotated[int, Path(ge=1, le=MAX_INT)]

router = APIRouter(
    prefix="/api/admin/reservations",
    tags=["Reservas administrativas"],
    dependencies=[Depends(require_roles(Role.MASTER, Role.ADMIN))],
)


class PeriodInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    start_at: AwareDatetime
    end_at: AwareDatetime

    @field_validator("start_at", "end_at", mode="before")
    @classmethod
    def require_iso_datetime(cls, value: object) -> datetime:
        if isinstance(value, str):
            try:
                return datetime.fromisoformat(value)
            except ValueError:
                pass
        raise ValueError("Informe data e hora com fuso horário em formato ISO.")

    @model_validator(mode="after")
    def validate_period(self) -> Self:
        try:
            self.start_at = self.start_at.astimezone(UTC)
            self.end_at = self.end_at.astimezone(UTC)
        except OverflowError:
            raise ValueError("O horário está fora do intervalo aceito.") from None
        if self.start_at >= self.end_at:
            raise ValueError("O início precisa ser anterior ao fim.")
        return self


class BookingInput(PeriodInput):
    resource_id: BodyId
    purpose: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
    ]


class ReservationInput(BookingInput):
    user_id: BodyId


def utc_timestamp(value: datetime) -> datetime:
    return value.astimezone(UTC)


UtcTimestamp = Annotated[AwareDatetime, AfterValidator(utc_timestamp)]


class SlotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    start_at: UtcTimestamp
    end_at: UtcTimestamp


class AvailabilityResponse(BaseModel):
    resource_id: int
    date: date
    duration_minutes: int
    slots: list[SlotResponse]


class ReservationRecord(SlotResponse):
    id: int
    user_id: int
    resource_id: int
    created_by: int
    purpose: str
    status: ReservationStatus
    canceled_at: UtcTimestamp | None
    canceled_by: int | None


class ReservationResponse(ReservationRecord):
    resource_name: str
    display_status: ReservationDisplayStatus
    can_cancel: bool

    @classmethod
    def from_record(
        cls, reservation: Reservation, resource_name: str, now: datetime
    ) -> Self:
        status = policy.display_status(reservation.status, reservation.period, now)
        return cls(
            **ReservationRecord.model_validate(reservation).model_dump(),
            resource_name=resource_name,
            display_status=status,
            can_cancel=status == ReservationDisplayStatus.RESERVED,
        )


class ReservationPage(BaseModel):
    items: list[ReservationResponse]
    total: int


@router.get("/availability")
def availability(
    response: Response,
    db: Database,
    resource_id: QueryId,
    day: Annotated[date, Query(alias="date")],
    duration_minutes: Annotated[int, Query(ge=1, le=MAX_INT)],
) -> AvailabilityResponse:
    try:
        slots = available_slots(db, resource_id, day, duration_minutes)
    except ReservableResourceNotFound:
        raise HTTPException(404, "Recurso ativo não encontrado.") from None
    except BookingPolicyViolation as error:
        raise HTTPException(422, str(error)) from None

    return availability_response(response, resource_id, day, duration_minutes, slots)


def availability_response(
    response: Response,
    resource_id: int,
    day: date,
    duration_minutes: int,
    slots: list[Period],
) -> AvailabilityResponse:
    response.headers["Cache-Control"] = "no-store"
    return AvailabilityResponse(
        resource_id=resource_id,
        date=day,
        duration_minutes=duration_minutes,
        slots=[SlotResponse.model_validate(slot) for slot in slots],
    )


@router.get("")
def index(
    response: Response,
    db: Database,
    user_id: QueryId,
    page: Annotated[int, Query(ge=1, le=MAX_INT)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> ReservationPage:
    try:
        rows, total = list_reservations(db, user_id, page=page, page_size=page_size)
    except CollaboratorNotFound:
        raise HTTPException(404, "Colaborador não encontrado.") from None
    now = policy.utc_now()
    response.headers["Cache-Control"] = "no-store"
    return ReservationPage(
        items=[ReservationResponse.from_record(row, name, now) for row, name in rows],
        total=total,
    )


@router.post("", status_code=201)
def create(
    payload: ReservationInput, db: Database, actor: CurrentUser
) -> ReservationResponse:
    return create_for(db, actor.id, payload.user_id, payload)


def create_for(
    db: Database, actor_id: int, user_id: int, payload: BookingInput
) -> ReservationResponse:
    try:
        reservation, resource_name = create_reservation(
            db,
            actor_id=actor_id,
            user_id=user_id,
            resource_id=payload.resource_id,
            period=Period(payload.start_at, payload.end_at),
            purpose=payload.purpose,
        )
    except ReservableResourceNotFound:
        raise HTTPException(404, "Recurso ativo não encontrado.") from None
    except CollaboratorNotFound:
        raise HTTPException(404, "Colaborador ativo não encontrado.") from None
    except BookingPolicyViolation as error:
        raise HTTPException(422, str(error)) from None
    except ReservationOverlap:
        raise HTTPException(409, "O recurso já está reservado nesse período.") from None
    return ReservationResponse.from_record(reservation, resource_name, policy.utc_now())


@router.post("/{reservation_id}/cancel")
def cancel(
    reservation_id: ReservationId, db: Database, actor: CurrentUser
) -> ReservationResponse:
    return cancel_for(db, reservation_id, actor.id)


def cancel_for(
    db: Database, reservation_id: int, actor_id: int, *, owner_id: int | None = None
) -> ReservationResponse:
    try:
        reservation, resource_name = cancel_reservation(
            db, reservation_id, actor_id, owner_id=owner_id
        )
    except ReservationNotFound:
        raise HTTPException(404, "Reserva não encontrada.") from None
    except CancellationClosed:
        raise HTTPException(
            409, "A reserva só pode ser cancelada antes do início."
        ) from None
    return ReservationResponse.from_record(reservation, resource_name, policy.utc_now())
