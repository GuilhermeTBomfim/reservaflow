from datetime import UTC, date, datetime, timedelta
from secrets import token_hex

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.orm import Session

from app.auth.config import AuthSettings
from app.auth.passwords import password_hash
from app.categories.models import Category
from app.main import app
from app.reservations import policy
from app.reservations.models import Reservation
from app.reservations.policy import BAHIA, ReservationStatus
from app.resources.models import Resource
from app.users.identity import Role
from app.users.models import User


def local(value: str) -> datetime:
    return datetime.fromisoformat(value).replace(tzinfo=BAHIA).astimezone(UTC)


def test_dashboard_reads_known_counts_in_bahia(
    configured_auth: tuple[Engine, AuthSettings], monkeypatch: pytest.MonkeyPatch
) -> None:
    engine, settings = configured_auth
    origin = next(iter(settings.allowed_origins))
    password = token_hex(16)
    hashed = password_hash.hash(password)
    now = local("2030-01-07T22:00")
    monkeypatch.setattr(policy, "utc_now", lambda: now)
    future_ids: list[int] = []

    with Session(engine) as db, db.begin():
        people = {}
        for name, role, active in (
            ("Master", Role.MASTER, True),
            ("Admin", Role.ADMIN, True),
            ("Colaborador", Role.COLLABORATOR, True),
            ("Inativo", Role.COLLABORATOR, False),
        ):
            user = User(
                name=name,
                last_name="Teste",
                email=f"{name.lower()}@example.org",
                role=role,
                is_active=active,
                password_hash=hashed,
            )
            people[name] = user
            db.add(user)
        category = Category(name="Salas")
        db.add(category)
        db.flush()

        def room(name: str, active: bool) -> Resource:
            return Resource(
                name=name,
                category_id=category.id,
                location="Térreo",
                capacity=10,
                image_url="/sala.png",
                is_active=active,
                min_booking_minutes=30,
                max_booking_minutes=90,
                slot_interval_minutes=30,
            )

        resource = room("Sala Ipê", True)
        db.add_all([resource, room("Sala antiga", False)])
        db.flush()

        for starts, status in (
            ("2029-12-31T23:00", ReservationStatus.FINISHED),
            ("2030-01-01T01:00", ReservationStatus.FINISHED),
            ("2030-01-07T00:00", ReservationStatus.FINISHED),
            ("2030-01-07T20:00", ReservationStatus.CANCELED),
            ("2030-01-07T22:00", ReservationStatus.RESERVED),
            ("2030-01-07T23:15", ReservationStatus.RESERVED),
            ("2030-01-08T00:00", ReservationStatus.RESERVED),
            ("2030-01-08T09:00", ReservationStatus.CANCELED),
        ):
            start = local(starts)
            canceled = status == ReservationStatus.CANCELED
            row = Reservation(
                user_id=people["Colaborador"].id,
                resource_id=resource.id,
                created_by=people["Admin"].id,
                start_at=start,
                end_at=start + timedelta(minutes=30),
                purpose="Dados controlados do dashboard",
                status=status,
                canceled_at=start - timedelta(minutes=30) if canceled else None,
                canceled_by=people["Admin"].id if canceled else None,
            )
            db.add(row)
            db.flush()
            if start > now and not canceled:
                future_ids.append(row.id)

    path = "/api/admin/dashboard"
    with TestClient(app, base_url=origin) as client:
        assert client.get(path).status_code == 401
        for name in ("master", "admin", "colaborador"):
            login = client.post(
                "/api/auth/login",
                headers={"Origin": origin},
                json={"email": f"{name}@example.org", "password": password},
            )
            assert login.status_code == 200
            response = client.get(
                path,
                headers={"Authorization": f"Bearer {login.json()['access_token']}"},
            )
            if name == "colaborador":
                assert response.status_code == 403
                continue
            assert response.status_code == 200
            assert response.headers["Cache-Control"] == "no-store"
            body = response.json()
            assert body["metrics"] == {
                "active_resources": 1,
                "today_reservations": 3,
                "upcoming_reservations": 2,
                "active_collaborators": 1,
            }
            assert body["daily_reservations"] == [
                {
                    "date": (date(2030, 1, 1) + timedelta(days=i)).isoformat(),
                    "count": count,
                }
                for i, count in enumerate([1, 0, 0, 0, 0, 0, 3])
            ]
            assert [item["id"] for item in body["upcoming"]] == future_ids
            late_today, tomorrow = body["upcoming"]
            for row in (late_today, tomorrow):
                assert row["resource_name"] == "Sala Ipê"
                assert row["collaborator_name"] == "Colaborador Teste"
                assert row["display_status"] == "reserved"
            assert datetime.fromisoformat(late_today["start_at"]) == local(
                "2030-01-07T23:15"
            )
            assert datetime.fromisoformat(tomorrow["start_at"]) == local(
                "2030-01-08T00:00"
            )


def test_collaborator_dashboard_counts_and_lists_only_own_reservations(
    configured_auth: tuple[Engine, AuthSettings], monkeypatch: pytest.MonkeyPatch
) -> None:
    engine, settings = configured_auth
    origin = next(iter(settings.allowed_origins))
    password = token_hex(16)
    hashed = password_hash.hash(password)
    now = local("2030-01-07T12:00")
    monkeypatch.setattr(policy, "utc_now", lambda: now)

    with Session(engine) as db, db.begin():
        users = [
            User(
                name=name,
                last_name="Teste",
                email=f"{name.lower()}@example.org",
                role=role,
                is_active=True,
                password_hash=hashed,
            )
            for name, role in (
                ("Titular", Role.COLLABORATOR),
                ("Outro", Role.COLLABORATOR),
                ("Admin", Role.ADMIN),
            )
        ]
        category = Category(name="Salas")
        db.add_all([*users, category])
        db.flush()
        owner, other, admin = users
        other_id = other.id
        room = Resource(
            name="Sala Ipê",
            category_id=category.id,
            location="Térreo",
            capacity=10,
            image_url="/sala.png",
            is_active=True,
            min_booking_minutes=30,
            max_booking_minutes=90,
            slot_interval_minutes=30,
        )
        db.add(room)
        db.flush()

        def book(
            user: User,
            starts: str,
            status: ReservationStatus = ReservationStatus.RESERVED,
        ) -> int:
            start = local(f"2030-01-07T{starts}")
            canceled = status == ReservationStatus.CANCELED
            row = Reservation(
                user_id=user.id,
                resource_id=room.id,
                created_by=admin.id,
                start_at=start,
                end_at=start + timedelta(minutes=30),
                purpose="Dados do painel",
                status=status,
                canceled_at=now - timedelta(minutes=5) if canceled else None,
                canceled_by=admin.id if canceled else None,
            )
            db.add(row)
            db.flush()
            return row.id

        settled = book(owner, "10:30", ReservationStatus.FINISHED)
        elapsed = book(owner, "11:30")
        ongoing = book(owner, "12:00")
        book(owner, "15:00")
        next_id = book(owner, "13:00")
        canceled_id = book(owner, "14:00", ReservationStatus.CANCELED)
        book(other, "12:30")
        book(other, "09:00", ReservationStatus.FINISHED)
        book(other, "16:00", ReservationStatus.CANCELED)

    path = "/api/dashboard"
    with TestClient(app, base_url=origin) as client:
        assert client.get(path).status_code == 401
        for name in ("admin", "titular", "outro"):
            login = client.post(
                "/api/auth/login",
                headers={"Origin": origin},
                json={"email": f"{name}@example.org", "password": password},
            )
            assert login.status_code == 200
            response = client.get(
                path,
                params={"user_id": other_id},
                headers={"Authorization": f"Bearer {login.json()['access_token']}"},
            )
            if name == "admin":
                assert response.status_code == 403
                continue
            assert response.status_code == 200
            assert response.headers["Cache-Control"] == "no-store"
            body = response.json()
            if name == "outro":
                assert body["metrics"] == {"upcoming": 1, "finished": 1, "canceled": 1}
                assert body["next_reservation"]["id"] != next_id
                continue
            assert body["metrics"] == {"upcoming": 2, "finished": 2, "canceled": 1}
            assert body["next_reservation"]["id"] == next_id
            assert [(row["id"], row["display_status"]) for row in body["recent"]] == [
                (ongoing, "in_progress"),
                (canceled_id, "canceled"),
                (elapsed, "finished"),
                (settled, "finished"),
            ]
            assert set(body["next_reservation"]) == {
                "id",
                "resource_name",
                "start_at",
                "end_at",
                "display_status",
            }
