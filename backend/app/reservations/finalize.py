import logging

from pydantic import ValidationError
from sqlalchemy import Connection, func, update
from sqlalchemy.exc import DBAPIError, SQLAlchemyError

from app.database import make_engine
from app.reservations.models import Reservation
from app.reservations.policy import ReservationStatus

logger = logging.getLogger(__name__)


def finish_expired(connection: Connection) -> int:
    result = connection.execute(
        update(Reservation)
        .where(
            Reservation.status == ReservationStatus.RESERVED,
            Reservation.end_at <= func.now(),
        )
        .values(status=ReservationStatus.FINISHED, updated_at=func.now())
    )
    return result.rowcount


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    try:
        with make_engine().begin() as connection:
            updated = finish_expired(connection)
    except DBAPIError as error:
        logger.error(
            "reservation_finalization_failed error=%s sqlstate=%s",
            type(error).__name__,
            getattr(error.orig, "sqlstate", None),
        )
        return 1
    except (SQLAlchemyError, ValidationError) as error:
        logger.error("reservation_finalization_failed error=%s", type(error).__name__)
        return 1
    logger.info("reservation_finalization_completed updated=%d", updated)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
