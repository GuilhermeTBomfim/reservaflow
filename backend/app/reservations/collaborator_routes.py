from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.auth.dependencies import CurrentUser, Database, require_roles
from app.reservations import policy
from app.reservations.errors import (
    CollaboratorNotFound,
    ReservableResourceNotFound,
    ReservationNotFound,
    ReservationOverlap,
)
from app.reservations.policy import Period
from app.reservations.routes import (
    MAX_INT,
    AvailabilityResponse,
    BookingInput,
    PeriodInput,
    ReservationId,
    ReservationPage,
    ReservationResponse,
    availability_response,
    cancel_for,
    create_for,
)
from app.reservations.service import (
    BookingPolicyViolation,
    RescheduleClosed,
    list_reservations,
    read_owned_reservation,
    reschedule_reservation,
    reschedule_slots,
)
from app.users.identity import Role

router = APIRouter(
    prefix="/api/reservations",
    tags=["Minhas reservas"],
    dependencies=[Depends(require_roles(Role.COLLABORATOR))],
)


@router.get("")
def index(
    response: Response,
    db: Database,
    actor: CurrentUser,
    page: Annotated[int, Query(ge=1, le=MAX_INT)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> ReservationPage:
    try:
        rows, total = list_reservations(db, actor.id, page=page, page_size=page_size)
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
    payload: BookingInput, db: Database, actor: CurrentUser
) -> ReservationResponse:
    return create_for(db, actor.id, actor.id, payload)


@router.get("/{reservation_id}")
def detail(
    reservation_id: ReservationId, response: Response, db: Database, actor: CurrentUser
) -> ReservationResponse:
    try:
        row, name = read_owned_reservation(db, reservation_id, actor.id)
    except ReservationNotFound:
        raise HTTPException(404, "Reserva não encontrada.") from None
    response.headers["Cache-Control"] = "no-store"
    return ReservationResponse.from_record(row, name, policy.utc_now())


@router.get("/{reservation_id}/availability")
def availability(
    reservation_id: ReservationId,
    response: Response,
    db: Database,
    actor: CurrentUser,
    day: Annotated[date, Query(alias="date")],
    duration_minutes: Annotated[int, Query(ge=1, le=MAX_INT)],
) -> AvailabilityResponse:
    try:
        resource_id, slots = reschedule_slots(
            db, reservation_id, actor.id, day, duration_minutes
        )
    except ReservationNotFound:
        raise HTTPException(404, "Reserva não encontrada.") from None
    except ReservableResourceNotFound:
        raise HTTPException(404, "Recurso ativo não encontrado.") from None
    except RescheduleClosed:
        raise HTTPException(
            409, "A reserva só pode ser reagendada antes do início."
        ) from None
    except BookingPolicyViolation as error:
        raise HTTPException(422, str(error)) from None
    return availability_response(response, resource_id, day, duration_minutes, slots)


@router.put("/{reservation_id}")
def reschedule(
    reservation_id: ReservationId,
    payload: PeriodInput,
    db: Database,
    actor: CurrentUser,
) -> ReservationResponse:
    try:
        row, name = reschedule_reservation(
            db, reservation_id, actor.id, Period(payload.start_at, payload.end_at)
        )
    except ReservationNotFound:
        raise HTTPException(404, "Reserva não encontrada.") from None
    except CollaboratorNotFound:
        raise HTTPException(404, "Colaborador ativo não encontrado.") from None
    except ReservableResourceNotFound:
        raise HTTPException(404, "Recurso ativo não encontrado.") from None
    except RescheduleClosed:
        raise HTTPException(
            409, "A reserva só pode ser reagendada antes do início."
        ) from None
    except BookingPolicyViolation as error:
        raise HTTPException(422, str(error)) from None
    except ReservationOverlap:
        raise HTTPException(409, "O recurso já está reservado nesse período.") from None
    return ReservationResponse.from_record(row, name, policy.utc_now())


@router.post("/{reservation_id}/cancel")
def cancel(
    reservation_id: ReservationId, db: Database, actor: CurrentUser
) -> ReservationResponse:
    return cancel_for(db, reservation_id, actor.id, owner_id=actor.id)
