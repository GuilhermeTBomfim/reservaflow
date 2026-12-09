from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from secrets import token_hex
from threading import Barrier
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, func, select, text
from sqlalchemy.orm import Session

from app.auth.config import AuthSettings
from app.auth.passwords import password_hash
from app.main import app
from app.reservations import policy
from app.reservations.models import Reservation
from app.reservations.policy import BAHIA, ReservationStatus
from app.settings import Settings
from app.users.identity import Role
from app.users.models import User

PATH = "/api/admin/reservations"
RESOURCES = "/api/admin/resources"
COLLABORATORS = "/api/admin/collaborators"
DAY = date(2030, 1, 7)


def moment(hour: int, minute: int, day: date = DAY) -> datetime:
    return datetime.combine(day, time(hour, minute), BAHIA).astimezone(UTC)


@dataclass
class Scenario:
    engine: Engine
    client: TestClient
    credentials: dict[str, dict[str, str]]
    users: dict[str, int]
    resource: dict[str, Any]

    @property
    def admin(self) -> dict[str, str]:
        return self.credentials["admin"]

    @property
    def resource_id(self) -> int:
        return int(self.resource["id"])

    def booking(
        self, start: datetime, end: datetime, *, person: str = "collaborator"
    ) -> dict[str, Any]:
        return {
            "user_id": self.users[person],
            "resource_id": self.resource_id,
            "start_at": start.isoformat(),
            "end_at": end.isoformat(),
            "purpose": "  Reunião da equipe  ",
        }

    def availability(self, *, day: date = DAY, duration: int = 30) -> Any:
        return self.client.get(
            f"{PATH}/availability",
            headers=self.admin,
            params={
                "resource_id": self.resource_id,
                "date": day,
                "duration_minutes": duration,
            },
        )


@pytest.fixture
def scenario(
    configured_auth: tuple[Engine, AuthSettings], monkeypatch: pytest.MonkeyPatch
) -> Scenario:
    engine, settings = configured_auth
    origin = next(iter(settings.allowed_origins))
    secret = token_hex(16)
    identities = (
        ("master", Role.MASTER, True),
        ("admin", Role.ADMIN, True),
        ("collaborator", Role.COLLABORATOR, True),
        ("other", Role.COLLABORATOR, True),
        ("inactive", Role.COLLABORATOR, False),
    )
    account_ids: dict[str, int] = {}
    with Session(engine) as db, db.begin():
        for name, role, active in identities:
            user = User(
                name=name,
                last_name="ReservaFlow",
                email=f"{name}@example.org",
                role=role,
                is_active=active,
                password_hash=password_hash.hash(secret),
            )
            db.add(user)
            db.flush()
            account_ids[name] = user.id
    client = TestClient(app, base_url=origin)
    credentials = {}
    for name in ("master", "admin", "collaborator"):
        response = client.post(
            "/api/auth/login",
            headers={"Origin": origin},
            json={"email": f"{name}@example.org", "password": secret},
        )
        assert response.status_code == 200
        credentials[name] = {
            "Authorization": f"Bearer {response.json()['access_token']}"
        }

    category = client.post(
        "/api/admin/categories", headers=credentials["admin"], json={"name": "Salas"}
    )
    assert category.status_code == 201
    data = {
        "category_id": category.json()["id"],
        "name": "Sala Ipê",
        "location": "Térreo",
        "capacity": 4,
        "image_url": "/imagens/ipe.webp",
        "min_booking_minutes": 30,
        "max_booking_minutes": 90,
        "slot_interval_minutes": 30,
        "availability": [
            {"day_of_week": DAY.weekday(), "start_time": "08:15", "end_time": "12:15"}
        ],
    }
    resource = client.post(RESOURCES, headers=credentials["admin"], json=data)
    assert resource.status_code == 201
    monkeypatch.setattr(policy, "utc_now", lambda: moment(8, 45))
    return Scenario(
        engine, client, credentials, account_ids, {**data, "id": resource.json()["id"]}
    )


def slot_starts(response: Any) -> list[datetime]:
    assert response.status_code == 200
    return [
        datetime.fromisoformat(slot["start_at"]).astimezone(UTC)
        for slot in response.json()["slots"]
    ]


def test_availability_uses_bahia_opening_and_half_open_intervals(
    scenario: Scenario,
) -> None:
    assert slot_starts(scenario.availability()) == [
        moment(9, 15),
        moment(9, 45),
        moment(10, 15),
        moment(10, 45),
        moment(11, 15),
        moment(11, 45),
    ]
    assert slot_starts(scenario.availability(day=DAY - timedelta(days=7))) == []
    assert slot_starts(scenario.availability(day=DAY + timedelta(days=1))) == []
    assert scenario.availability(duration=45).status_code == 422
    booking = scenario.booking(moment(9, 45), moment(10, 45))
    first = scenario.client.post(PATH, headers=scenario.admin, json=booking)
    assert first.status_code == 201
    assert slot_starts(scenario.availability()) == [
        moment(9, 15),
        moment(10, 45),
        moment(11, 15),
        moment(11, 45),
    ]
    assert slot_starts(scenario.availability(duration=60)) == [
        moment(10, 45),
        moment(11, 15),
    ]
    assert (
        scenario.client.post(PATH, headers=scenario.admin, json=booking).status_code
        == 409
    )

    adjacent = scenario.booking(moment(10, 45), moment(11, 15), person="other")
    second = scenario.client.post(
        PATH, headers=scenario.credentials["master"], json=adjacent
    )
    assert second.status_code == 201
    assert second.json()["created_by"] == scenario.users["master"]

    # A non-canceled historical row still participates in the exclusion constraint.
    with Session(scenario.engine) as db, db.begin():
        row = db.get(Reservation, first.json()["id"])
        assert row is not None
        row.status = ReservationStatus.FINISHED
    assert (
        scenario.client.post(PATH, headers=scenario.admin, json=booking).status_code
        == 409
    )
    assert moment(9, 45) not in slot_starts(scenario.availability())


def test_reservation_validation_authorization_and_history(scenario: Scenario) -> None:
    client, admin = scenario.client, scenario.admin
    user_id = scenario.users["collaborator"]
    valid = scenario.booking(moment(9, 15), moment(9, 45))
    assert client.get(PATH, params={"user_id": user_id}).status_code == 401
    assert (
        client.get(
            PATH,
            headers=scenario.credentials["collaborator"],
            params={"user_id": user_id},
        ).status_code
        == 403
    )
    assert (
        client.post(
            PATH, headers=scenario.credentials["collaborator"], json=valid
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"{PATH}/availability",
            headers=scenario.credentials["collaborator"],
            params={
                "resource_id": scenario.resource_id,
                "date": DAY,
                "duration_minutes": 30,
            },
        ).status_code
        == 403
    )

    invalid = (
        scenario.booking(moment(8, 45), moment(9, 15)),
        scenario.booking(moment(9, 30), moment(10, 0)),
        scenario.booking(moment(9, 15), moment(10, 0)),
        scenario.booking(moment(12, 15), moment(12, 45)),
        scenario.booking(moment(9, 15), moment(9, 15)),
        scenario.booking(
            moment(9, 15, DAY + timedelta(days=1)),
            moment(9, 45, DAY + timedelta(days=1)),
        ),
        {**valid, "start_at": "2030-01-07T09:15:00"},
        {**valid, "start_at": str(int(moment(9, 15).timestamp()))},
        {**valid, "purpose": " \t "},
        {**valid, "purpose": "x" * 1001},
        {**valid, "status": "finished"},
    )
    for invalid_payload in invalid:
        assert client.post(PATH, headers=admin, json=invalid_payload).status_code == 422
    for person in ("inactive", "admin"):
        assert (
            client.post(
                PATH, headers=admin, json={**valid, "user_id": scenario.users[person]}
            ).status_code
            == 404
        )

    created = client.post(PATH, headers=admin, json=valid)
    assert created.status_code == 201
    entry = created.json()
    assert entry["purpose"] == "Reunião da equipe"
    assert entry["created_by"] == scenario.users["admin"]
    assert entry["can_cancel"] is True
    assert (
        client.post(
            f"{PATH}/{entry['id']}/cancel", headers=scenario.credentials["collaborator"]
        ).status_code
        == 403
    )
    assert client.get(
        PATH, headers=admin, params={"user_id": scenario.users["other"]}
    ).json() == {"items": [], "total": 0}
    assert client.get(
        PATH, headers=admin, params={"user_id": user_id, "page": 2, "page_size": 1}
    ).json() == {"items": [], "total": 1}

    disabled = client.post(f"{COLLABORATORS}/{user_id}/deactivate", headers=admin)
    assert disabled.status_code == 200
    assert (
        client.post(
            PATH, headers=admin, json=scenario.booking(moment(10, 15), moment(10, 45))
        ).status_code
        == 404
    )
    assert client.get(PATH, headers=admin, params={"user_id": user_id}).json()[
        "items"
    ] == [entry]
    response = client.post(
        f"{PATH}/{entry['id']}/cancel", headers=scenario.credentials["master"]
    )
    assert response.status_code == 200
    canceled = response.json()
    assert canceled["status"] == canceled["display_status"] == "canceled"
    assert canceled["can_cancel"] is False
    assert canceled["canceled_by"] == scenario.users["master"]
    assert datetime.fromisoformat(canceled["canceled_at"]).astimezone(UTC) == moment(
        8, 45
    )
    assert client.post(f"{PATH}/{entry['id']}/cancel", headers=admin).json() == canceled
    assert moment(9, 15) in slot_starts(scenario.availability())
    with Session(scenario.engine) as db:
        stored = db.get(Reservation, entry["id"])
        assert stored is not None and stored.canceled_by == scenario.users["master"]


def test_resource_guards_and_status_boundaries(
    scenario: Scenario, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, admin = scenario.client, scenario.admin
    resource = dict(scenario.resource)
    resource_path = f"{RESOURCES}/{resource.pop('id')}"
    future = client.post(
        PATH, headers=admin, json=scenario.booking(moment(9, 15), moment(10, 15))
    )
    assert future.status_code == 201
    entry = future.json()
    cancel = f"{PATH}/{entry['id']}/cancel"

    assert (
        client.put(
            resource_path, headers=admin, json={**resource, "name": "Sala atualizada"}
        ).status_code
        == 200
    )
    assert (
        client.put(
            resource_path, headers=admin, json={**resource, "max_booking_minutes": 30}
        ).status_code
        == 409
    )
    assert (
        client.put(
            resource_path,
            headers=admin,
            json={
                **resource,
                "availability": [
                    {
                        "day_of_week": DAY.weekday(),
                        "start_time": "08:30",
                        "end_time": "12:30",
                    }
                ],
            },
        ).status_code
        == 409
    )
    assert client.post(f"{resource_path}/deactivate", headers=admin).status_code == 409
    [current] = client.get(RESOURCES, headers=admin).json()["items"]
    assert current["name"] == "Sala atualizada" and current["max_booking_minutes"] == 90

    def listed() -> Any:
        return client.get(
            PATH, headers=admin, params={"user_id": entry["user_id"]}
        ).json()["items"][0]

    monkeypatch.setattr(policy, "utc_now", lambda: moment(9, 15))
    assert listed()["display_status"] == "in_progress"
    assert listed()["can_cancel"] is False
    assert client.post(cancel, headers=admin).status_code == 409
    assert client.post(f"{resource_path}/deactivate", headers=admin).status_code == 409

    monkeypatch.setattr(policy, "utc_now", lambda: moment(10, 15))
    assert listed()["display_status"] == "finished"
    assert listed()["status"] == "reserved"
    assert client.post(cancel, headers=admin).status_code == 409
    assert client.post(f"{resource_path}/deactivate", headers=admin).status_code == 200
    assert scenario.availability().status_code == 404
    assert (
        client.post(
            PATH, headers=admin, json=scenario.booking(moment(11, 15), moment(11, 45))
        ).status_code
        == 404
    )
    assert listed()["canceled_at"] is None


def race(first: Callable[[], int], second: Callable[[], int]) -> tuple[int, int]:
    barrier = Barrier(2)

    def run(work: Callable[[], int]) -> int:
        barrier.wait(timeout=8)
        return work()

    with ThreadPoolExecutor(max_workers=2) as executor:
        pending_first = executor.submit(run, first)
        pending_second = executor.submit(run, second)
        return pending_first.result(timeout=15), pending_second.result(timeout=15)


def test_concurrent_http_reservations_leave_one_row(scenario: Scenario) -> None:
    def book(start: datetime, end: datetime) -> int:
        with TestClient(app) as client:
            return int(
                client.post(
                    PATH, headers=scenario.admin, json=scenario.booking(start, end)
                ).status_code
            )

    result = race(
        lambda: book(moment(9, 15), moment(10, 15)),
        lambda: book(moment(9, 45), moment(10, 45)),
    )
    assert sorted(result) == [201, 409]
    with scenario.engine.connect() as connection:
        assert connection.scalar(select(func.count()).select_from(Reservation)) == 1
        assert connection.scalar(text("SELECT current_user")) == Settings().db_user
        assert connection.scalar(
            text(
                "SELECT has_database_privilege(current_user, current_database(), 'CREATE')"
            )
        )
        assert (
            connection.scalar(
                text("SELECT extname FROM pg_extension WHERE extname = 'btree_gist'")
            )
            == "btree_gist"
        )


@pytest.mark.parametrize("action", ["resource", "collaborator"])
def test_booking_is_serialized_with_deactivation(
    scenario: Scenario, action: str
) -> None:
    target = (
        f"{RESOURCES}/{scenario.resource_id}"
        if action == "resource"
        else f"{COLLABORATORS}/{scenario.users['collaborator']}"
    )
    data = scenario.booking(moment(9, 15), moment(9, 45))

    def book() -> int:
        with TestClient(app) as client:
            return int(client.post(PATH, headers=scenario.admin, json=data).status_code)

    def deactivate() -> int:
        with TestClient(app) as client:
            return int(
                client.post(f"{target}/deactivate", headers=scenario.admin).status_code
            )

    result = race(book, deactivate)
    assert (
        result in {(201, 409), (404, 200)}
        if action == "resource"
        else result in {(201, 200), (404, 200)}
    )
    with Session(scenario.engine) as db:
        assert db.scalar(select(func.count()).select_from(Reservation)) == int(
            result[0] == 201
        )


def test_booking_is_serialized_with_policy_edit(scenario: Scenario) -> None:
    updated = dict(scenario.resource)
    updated.pop("id")
    updated["availability"] = [
        {"day_of_week": DAY.weekday(), "start_time": "08:30", "end_time": "12:30"}
    ]
    data = scenario.booking(moment(9, 15), moment(9, 45))

    def book() -> int:
        with TestClient(app) as client:
            return int(client.post(PATH, headers=scenario.admin, json=data).status_code)

    def edit() -> int:
        with TestClient(app) as client:
            return int(
                client.put(
                    f"{RESOURCES}/{scenario.resource_id}",
                    headers=scenario.admin,
                    json=updated,
                ).status_code
            )

    result = race(book, edit)
    assert result in {(201, 409), (422, 200)}
    assert moment(9, 15) not in slot_starts(scenario.availability())


def test_collaborator_catalog_filters_before_paginating(scenario: Scenario) -> None:
    client = scenario.client
    headers = scenario.credentials["collaborator"]
    catalog = "/api/catalog"
    resources = f"{catalog}/resources"
    data = {key: value for key, value in scenario.resource.items() if key != "id"}
    inactive_id = 0
    for name in ("Sala Acácia", "Sala Inativa"):
        response = client.post(
            RESOURCES,
            headers=scenario.admin,
            json={**data, "name": name},
        )
        assert response.status_code == 201
        if name == "Sala Inativa":
            inactive_id = response.json()["id"]
            assert (
                client.post(
                    f"{RESOURCES}/{inactive_id}/deactivate", headers=scenario.admin
                ).status_code
                == 200
            )

    assert inactive_id > 0
    first = client.get(
        resources, headers=headers, params={"search": "sala", "page_size": 1}
    ).json()
    assert first["total"] == 2
    assert first["items"][0]["name"] == "Sala Acácia"
    assert client.get(f"{resources}/{inactive_id}", headers=headers).status_code == 404
    assert client.get(resources).status_code == 401
    assert client.get(resources, headers=scenario.admin).status_code == 403
    assert (
        client.get(f"{resources}/{scenario.resource_id}", headers=headers).json()[
            "name"
        ]
        == "Sala Ipê"
    )

    booking = client.post(
        PATH,
        headers=scenario.admin,
        json=scenario.booking(moment(9, 45), moment(10, 45)),
    )
    assert booking.status_code == 201
    query = {
        "date": DAY,
        "start_time": "09:15",
        "category_id": scenario.resource["category_id"],
        "search": "sala",
        "page": 2,
        "page_size": 1,
    }
    default_duration = client.get(resources, headers=headers, params=query).json()
    assert default_duration["total"] == 2
    assert default_duration["items"][0]["id"] == scenario.resource_id
    duration = client.get(
        resources, headers=headers, params={**query, "duration_minutes": 60}
    ).json()
    assert duration == {"total": 1, "items": []}
    assert client.get(
        resources, headers=headers, params={**query, "start_time": "09:00"}
    ).json() == {"total": 0, "items": []}
    day_query = {key: value for key, value in query.items() if key != "start_time"}
    any_slot = client.get(resources, headers=headers, params=day_query)
    assert any_slot.status_code == 200
    assert any_slot.json()["total"] == 2
    assert any_slot.json()["items"][0]["id"] == scenario.resource_id
    assert (
        client.get(
            resources, headers=headers, params={"start_time": "09:15"}
        ).status_code
        == 422
    )

    params = {"date": DAY, "duration_minutes": 30, "resource_id": scenario.resource_id}
    slots = client.get(f"{catalog}/availability", headers=headers, params=params)
    assert slot_starts(slots) == slot_starts(scenario.availability())
    assert (
        client.get(
            f"{catalog}/availability",
            headers=headers,
            params={**params, "resource_id": inactive_id},
        ).status_code
        == 404
    )


def test_collaborator_manages_only_own_reservations_and_conflict_rolls_back(
    scenario: Scenario, monkeypatch: pytest.MonkeyPatch
) -> None:
    client = scenario.client
    mine = "/api/reservations"
    headers = scenario.credentials["collaborator"]
    data = scenario.booking(moment(9, 15), moment(9, 45))
    forged = {**data, "user_id": scenario.users["other"]}
    assert client.post(mine, headers=headers, json=forged).status_code == 422
    del data["user_id"]
    assert (
        client.post(mine, headers=headers, json={**data, "purpose": " "}).status_code
        == 422
    )
    created = client.post(mine, headers=headers, json=data)
    assert created.status_code == 201
    original = created.json()
    path = f"{mine}/{original['id']}"
    assert (
        original["user_id"] == original["created_by"] == scenario.users["collaborator"]
    )
    assert original["purpose"] == "Reunião da equipe"

    occupied = scenario.booking(moment(10, 15), moment(10, 45), person="other")
    other = client.post(PATH, headers=scenario.admin, json=occupied)
    assert other.status_code == 201
    foreign = f"{mine}/{other.json()['id']}"
    assert client.get(mine, headers=headers).json()["items"] == [original]
    assert client.get(mine, headers=scenario.admin).status_code == 403
    assert client.get(foreign, headers=headers).status_code == 404
    assert client.post(f"{foreign}/cancel", headers=headers).status_code == 404

    params = {"date": DAY, "duration_minutes": 30}
    assert (
        client.get(
            f"{foreign}/availability", headers=headers, params=params
        ).status_code
        == 404
    )
    alternatives = slot_starts(
        client.get(f"{path}/availability", headers=headers, params=params)
    )
    assert moment(9, 15) in alternatives
    assert moment(10, 15) not in alternatives

    conflicting_period = {key: occupied[key] for key in ("start_at", "end_at")}
    assert (
        client.put(foreign, headers=headers, json=conflicting_period).status_code == 404
    )
    assert client.put(path, headers=headers, json=conflicting_period).status_code == 409
    assert client.get(path, headers=headers).json() == original
    with Session(scenario.engine) as db:
        reservation = db.get(Reservation, original["id"])
        assert reservation is not None
        assert reservation.start_at == moment(9, 15)
        assert reservation.end_at == moment(9, 45)

    new_time = {
        "start_at": moment(10, 45).isoformat(),
        "end_at": moment(11, 15).isoformat(),
    }
    off_grid = {**new_time, "start_at": moment(10, 40).isoformat()}
    assert client.put(path, headers=headers, json=off_grid).status_code == 422
    changed = client.put(path, headers=headers, json=new_time)
    assert changed.status_code == 200
    assert changed.json()["id"] == original["id"]
    assert changed.json()["created_by"] == original["created_by"]
    assert changed.json()["purpose"] == original["purpose"]
    assert moment(9, 15) in slot_starts(scenario.availability())
    assert moment(10, 45) not in slot_starts(scenario.availability())

    canceled = client.post(f"{path}/cancel", headers=headers)
    assert canceled.status_code == 200
    assert canceled.json()["display_status"] == "canceled"
    assert canceled.json()["canceled_by"] == scenario.users["collaborator"]
    assert moment(10, 45) in slot_starts(scenario.availability())
    assert client.get(mine, headers=headers).json()["items"] == [canceled.json()]

    started = scenario.booking(moment(11, 15), moment(11, 45))
    del started["user_id"]
    scheduled = client.post(mine, headers=headers, json=started)
    assert scheduled.status_code == 201
    active = f"{mine}/{scheduled.json()['id']}"
    monkeypatch.setattr(policy, "utc_now", lambda: moment(11, 15))
    assert client.put(active, headers=headers, json=new_time).status_code == 409
    assert client.post(f"{active}/cancel", headers=headers).status_code == 409


def test_catalog_day_filter_excludes_full_day_and_reopens_after_cancel(
    scenario: Scenario,
) -> None:
    client = scenario.client
    resources = "/api/catalog/resources"
    headers = scenario.credentials["collaborator"]

    def by_day(day: date = DAY, duration: int | None = None) -> list[int]:
        params: dict[str, date | int] = {"date": day}
        if duration is not None:
            params["duration_minutes"] = duration
        response = client.get(resources, headers=headers, params=params)
        assert response.status_code == 200
        return [resource["id"] for resource in response.json()["items"]]

    morning = client.post(
        PATH,
        headers=scenario.admin,
        json=scenario.booking(moment(9, 15), moment(10, 45)),
    )
    assert morning.status_code == 201
    assert by_day(duration=90) == [scenario.resource_id]
    assert by_day(duration=45) == []
    assert by_day(DAY + timedelta(days=1)) == []
    assert by_day(DAY - timedelta(days=7)) == []
    late = client.post(
        PATH,
        headers=scenario.admin,
        json=scenario.booking(moment(10, 45), moment(12, 15)),
    )
    assert late.status_code == 201
    assert by_day() == []
    assert (
        client.post(
            f"{PATH}/{morning.json()['id']}/cancel", headers=scenario.admin
        ).status_code
        == 200
    )
    assert by_day() == [scenario.resource_id]


def test_concurrent_reschedules_preserve_losing_interval(scenario: Scenario) -> None:
    endpoint = "/api/reservations"
    headers = scenario.credentials["collaborator"]
    originals: dict[int, datetime] = {}
    for first_minute, last_minute in ((15, 45), (45, 75)):
        start = moment(9, 0) + timedelta(minutes=first_minute)
        end = moment(9, 0) + timedelta(minutes=last_minute)
        data = scenario.booking(start, end)
        del data["user_id"]
        response = scenario.client.post(endpoint, headers=headers, json=data)
        assert response.status_code == 201
        originals[int(response.json()["id"])] = start
    first_id, second_id = originals
    target_start, target_end = moment(10, 45), moment(11, 15)

    def reschedule(reservation_id: int) -> int:
        with TestClient(app) as client:
            response = client.put(
                f"{endpoint}/{reservation_id}",
                headers=headers,
                json={
                    "start_at": target_start.isoformat(),
                    "end_at": target_end.isoformat(),
                },
            )
            return int(response.status_code)

    statuses = race(lambda: reschedule(first_id), lambda: reschedule(second_id))
    assert sorted(statuses) == [200, 409]
    with Session(scenario.engine) as db:
        stored = {
            reservation.id: (reservation.start_at, reservation.end_at)
            for reservation in db.scalars(select(Reservation))
        }
    assert stored.keys() == originals.keys()
    for reservation_id, status in zip((first_id, second_id), statuses, strict=True):
        expected = (
            (target_start, target_end)
            if status == 200
            else (
                originals[reservation_id],
                originals[reservation_id] + timedelta(minutes=30),
            )
        )
        assert stored[reservation_id] == expected


def test_catalog_finds_room_at_exact_opening_on_reported_date(
    scenario: Scenario, monkeypatch: pytest.MonkeyPatch
) -> None:
    day = date(2026, 12, 22)
    monkeypatch.setattr(policy, "utc_now", lambda: moment(13, 0, date(2026, 12, 9)))
    room = {
        **{key: value for key, value in scenario.resource.items() if key != "id"},
        "name": "Sala",
        "max_booking_minutes": 120,
        "availability": [
            {
                "day_of_week": weekday,
                "start_time": "09:00",
                "end_time": "13:00" if weekday == 5 else "18:00",
            }
            for weekday in range(6)
        ],
    }
    created = scenario.client.post(RESOURCES, headers=scenario.admin, json=room)
    assert created.status_code == 201
    room_id = created.json()["id"]
    headers = scenario.credentials["collaborator"]
    search = {"search": "sala", "date": day, "start_time": "09:00"}
    response = scenario.client.get(
        "/api/catalog/resources", headers=headers, params=search
    )
    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert [item["id"] for item in response.json()["items"]] == [room_id]
    response = scenario.client.get(
        "/api/catalog/resources",
        headers=headers,
        params={**search, "start_time": "21:00"},
    )
    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0}
