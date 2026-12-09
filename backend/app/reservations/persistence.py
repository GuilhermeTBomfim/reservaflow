from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.reservations.errors import (
    CollaboratorNotFound,
    ReservableResourceNotFound,
    ReservationNotFound,
    ReservationOverlap,
)
from app.reservations.models import Reservation
from app.resources.models import Resource
from app.users.identity import Role
from app.users.models import User


@contextmanager
def reservation_write(db: Session) -> Iterator[None]:
    try:
        with db.begin():
            yield
    except IntegrityError as error:
        diagnostic = getattr(error.orig, "diag", None)
        if (
            getattr(error.orig, "sqlstate", None) == "23P01"
            and getattr(diagnostic, "constraint_name", None)
            == "ex_reservations_resource_period"
        ):
            raise ReservationOverlap from None
        raise


def lock_active_collaborator(db: Session, user_id: int) -> None:
    user = db.scalar(
        select(User.id)
        .where(
            User.id == user_id, User.role == Role.COLLABORATOR, User.is_active.is_(True)
        )
        .with_for_update()
    )
    if user is None:
        raise CollaboratorNotFound


def lock_active_resource(db: Session, resource_id: int) -> Resource:
    resource = db.scalar(
        select(Resource)
        .where(Resource.id == resource_id, Resource.is_active.is_(True))
        .with_for_update()
    )
    if resource is None:
        raise ReservableResourceNotFound
    return resource


def lock_owned_resource(db: Session, reservation_id: int, user_id: int) -> Resource:
    resource = db.scalar(
        select(Resource)
        .join(Reservation, Reservation.resource_id == Resource.id)
        .where(Reservation.id == reservation_id, Reservation.user_id == user_id)
        .with_for_update(of=Resource)
    )
    if resource is None:
        raise ReservationNotFound
    return resource


def lock_reservation(db: Session, reservation_id: int) -> Reservation:
    reservation = db.get(Reservation, reservation_id, with_for_update=True)
    if reservation is None:
        raise ReservationNotFound
    return reservation
