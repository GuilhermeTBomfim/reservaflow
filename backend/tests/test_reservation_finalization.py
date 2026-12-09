import logging
import os
import subprocess
from datetime import datetime, timedelta
from pathlib import Path
from time import monotonic, sleep

import pytest
from alembic.config import Config
from sqlalchemy import Connection, Engine, func, select, text
from sqlalchemy.orm import Session

from app.categories.models import Category
from app.database import make_engine
from app.reservations import finalize
from app.reservations.models import Reservation
from app.reservations.policy import ReservationStatus
from app.resources.models import Resource
from app.users.identity import Role
from app.users.models import User

ROOT = Path(__file__).resolve().parents[2]


def insert_reservations(connection: Connection, now: datetime) -> dict[str, int]:
    with Session(connection) as session:
        category = Category(name="Categoria do scheduler")
        user = User(
            name="Conta",
            last_name="Scheduler",
            email="scheduler-fixture@example.org",
            role=Role.COLLABORATOR,
            is_active=True,
            password_hash="unused",
        )
        session.add_all([category, user])
        session.flush()
        resource = Resource(
            name="Sala do scheduler",
            category_id=category.id,
            location="Térreo",
            capacity=2,
            image_url="/scheduler.png",
            is_active=True,
            min_booking_minutes=30,
            max_booking_minutes=90,
            slot_interval_minutes=30,
        )
        session.add(resource)
        session.flush()
        ids = {}
        for name, start, status in (
            ("overdue", -90, ReservationStatus.RESERVED),
            ("boundary", -30, ReservationStatus.RESERVED),
            ("ongoing", 0, ReservationStatus.RESERVED),
            ("canceled", -60, ReservationStatus.CANCELED),
            ("finished", -120, ReservationStatus.FINISHED),
        ):
            start_at = now + timedelta(minutes=start)
            reservation = Reservation(
                user_id=user.id,
                resource_id=resource.id,
                created_by=user.id,
                purpose=name,
                start_at=start_at,
                end_at=start_at + timedelta(minutes=30),
                status=status,
                updated_at=now - timedelta(hours=3),
                canceled_at=start_at - timedelta(hours=1)
                if name == "canceled"
                else None,
                canceled_by=user.id if name == "canceled" else None,
            )
            session.add(reservation)
            session.flush()
            ids[name] = reservation.id
        return ids


def reservation_state(
    connection: Connection, ids: dict[str, int]
) -> dict[str, tuple[ReservationStatus, datetime, datetime | None, int | None]]:
    names = {value: key for key, value in ids.items()}
    rows = connection.execute(
        select(
            Reservation.id,
            Reservation.status,
            Reservation.updated_at,
            Reservation.canceled_at,
            Reservation.canceled_by,
        ).where(Reservation.id.in_(names))
    )
    return {
        names[row.id]: (row.status, row.updated_at, row.canceled_at, row.canceled_by)
        for row in rows
    }


def test_finalizer_uses_database_boundary_and_is_idempotent(
    identity_db: tuple[Engine, Config],
) -> None:
    engine, _ = identity_db
    with engine.begin() as connection:
        now = connection.execute(select(func.now())).scalar_one()
        ids = insert_reservations(connection, now)
        before = reservation_state(connection, ids)
        assert finalize.finish_expired(connection) == 2
    with engine.begin() as connection:
        after = reservation_state(connection, ids)
        assert after == {
            **before,
            "overdue": (ReservationStatus.FINISHED, now, None, None),
            "boundary": (ReservationStatus.FINISHED, now, None, None),
        }
        assert finalize.finish_expired(connection) == 0
        assert reservation_state(connection, ids) == after


def test_finalizer_rolls_back_and_recovers_on_retry(
    identity_db: tuple[Engine, Config],
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    engine, _ = identity_db
    with engine.begin() as connection:
        now = connection.execute(select(func.now())).scalar_one()
        ids = insert_reservations(connection, now)
        before = reservation_state(connection, ids)
        connection.execute(
            text("""
                CREATE FUNCTION fail_finalization() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    RAISE EXCEPTION 'private payload';
                END;
                $$
            """)
        )
        connection.execute(
            text("""
                CREATE TRIGGER fail_finalization AFTER UPDATE ON reservations
                FOR EACH STATEMENT EXECUTE FUNCTION fail_finalization()
            """)
        )

    monkeypatch.setattr(finalize, "make_engine", lambda: engine)
    with caplog.at_level(logging.INFO):
        assert finalize.main() == 1
        assert "reservation_finalization_failed error=" in caplog.text
        assert "sqlstate=P0001" in caplog.text
        assert "private payload" not in caplog.text
        assert "reservation_finalization_completed" not in caplog.text

        with engine.begin() as connection:
            assert reservation_state(connection, ids) == before
            connection.execute(text("DROP TRIGGER fail_finalization ON reservations"))

        assert finalize.main() == 0
        assert "reservation_finalization_completed updated=2" in caplog.text
    with engine.connect() as connection:
        after = reservation_state(connection, ids)
        for name in ("overdue", "boundary"):
            assert after[name][0] == ReservationStatus.FINISHED
            assert after[name][1] > before[name][1]
        for name in ("ongoing", "canceled", "finished"):
            assert after[name] == before[name]


def test_scheduler_recovers_in_compose() -> None:
    project = os.environ.get("RESERVAFLOW_TEST_SCHEDULER_PROJECT")
    if not project:
        pytest.skip(
            "Execute make test-e2e para testar o reinício do scheduler no Compose."
        )

    def compose(*args: str) -> str:
        return subprocess.check_output(
            [
                "docker",
                "compose",
                "--project-name",
                project,
                "--env-file",
                ".env.example",
                "-f",
                "docker-compose.yml",
                "-f",
                "docker-compose.test.yml",
                *args,
            ],
            cwd=ROOT,
            text=True,
            timeout=45,
        )

    compose("stop", "scheduler", "backend")
    engine = make_engine()
    with engine.begin() as connection:
        now = connection.execute(select(func.now())).scalar_one()
        ids = insert_reservations(connection, now)
        before = reservation_state(connection, ids)

    compose("restart", "scheduler")
    assert not compose("ps", "--status", "running", "--quiet", "backend").strip()
    deadline = monotonic() + 75
    while monotonic() < deadline:
        with engine.connect() as connection:
            after = reservation_state(connection, ids)
        if after["boundary"][0] == ReservationStatus.FINISHED and (
            "reservation_finalization_completed updated=2"
            in compose("logs", "scheduler")
        ):
            break
        sleep(1)
    else:
        pytest.fail("O cron não finalizou as reservas após o reinício.")

    for name in ("overdue", "boundary"):
        assert after[name][0] == ReservationStatus.FINISHED
        assert after[name][1] > before[name][1]
    for name in ("ongoing", "canceled", "finished"):
        assert after[name] == before[name]
