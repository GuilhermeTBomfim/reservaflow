from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from secrets import token_hex
from threading import Barrier
from typing import Any

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import Engine, select
from sqlalchemy.orm import Session

from app.auth.config import AuthSettings
from app.auth.passwords import password_hash
from app.categories.models import Category
from app.main import app
from app.resources.models import ResourceAvailability
from app.users.identity import Role
from app.users.models import User

PATH = "/api/admin/resources"
CATEGORIES = "/api/admin/categories"


@pytest.fixture
def staff(
    configured_auth: tuple[Engine, AuthSettings],
) -> tuple[Engine, TestClient, dict[str, str], dict[str, str]]:
    engine, settings = configured_auth
    origin = next(iter(settings.allowed_origins))
    secret = token_hex(16)

    with Session(engine) as db, db.begin():
        db.add_all(
            User(
                name="Conta",
                last_name=role.value,
                email=f"{role.value}@example.org",
                password_hash=password_hash.hash(secret),
                role=role,
            )
            for role in (Role.ADMIN, Role.COLLABORATOR)
        )
    client = TestClient(app, base_url=origin)

    def headers(role: Role) -> dict[str, str]:
        login = client.post(
            "/api/auth/login",
            headers={"Origin": origin},
            json={"email": f"{role.value}@example.org", "password": secret},
        )
        assert login.status_code == 200
        return {"Authorization": f"Bearer {login.json()['access_token']}"}

    return engine, client, headers(Role.ADMIN), headers(Role.COLLABORATOR)


def payload(category_id: int) -> dict[str, Any]:
    return {
        "category_id": category_id,
        "name": " Sala Ipê ",
        "location": "Térreo",
        "capacity": 5,
        "image_url": "/imagens/sala.webp",
        "min_booking_minutes": 30,
        "max_booking_minutes": 90,
        "slot_interval_minutes": 30,
        "availability": [
            {"day_of_week": 2, "start_time": "09:00", "end_time": "18:00"},
            {"day_of_week": 0, "start_time": "08:00", "end_time": "17:00"},
        ],
    }


def test_manage_resources_and_verify_category_dependency(
    staff: tuple[Engine, TestClient, dict[str, str], dict[str, str]],
) -> None:
    engine, client, admin, collaborator = staff
    category = client.post(CATEGORIES, headers=admin, json={"name": "Salas"})
    assert category.status_code == 201
    category_id = category.json()["id"]
    other = client.post(CATEGORIES, headers=admin, json={"name": "Reuniões"}).json()[
        "id"
    ]
    data = payload(category_id)
    assert client.get(PATH).status_code == 401
    assert client.get(PATH, headers=collaborator).status_code == 403
    assert client.post(PATH, headers=collaborator, json=data).status_code == 403
    assert (
        client.post(
            PATH, headers=admin, json={**data, "category_id": 2_147_483_647}
        ).status_code
        == 404
    )

    first = client.post(PATH, headers=admin, json=data)
    assert first.status_code == 201
    resource = first.json()
    resource_id = resource["id"]
    detail_path = f"{PATH}/{resource_id}"
    assert client.get(detail_path).status_code == 401
    assert client.get(detail_path, headers=collaborator).status_code == 403
    assert client.get(detail_path, headers=admin).json() == resource
    assert client.get(f"{PATH}/2147483647", headers=admin).status_code == 404
    assert resource["category"] == category.json()
    assert resource["name"] == "Sala Ipê" and resource["is_active"]
    assert [window["day_of_week"] for window in resource["availability"]] == [0, 2]
    assert resource["availability"][0]["start_time"] == "08:00:00"
    assert (
        client.put(f"{PATH}/{resource_id}", headers=collaborator, json=data).status_code
        == 403
    )
    assert (
        client.post(
            f"{PATH}/{resource_id}/deactivate", headers=collaborator
        ).status_code
        == 403
    )

    with Session(engine) as db:
        monday_id = db.scalar(
            select(ResourceAvailability.id).where(
                ResourceAvailability.resource_id == resource_id,
                ResourceAvailability.day_of_week == 0,
            )
        )
        assert monday_id is not None

    changed = client.put(
        f"{PATH}/{resource_id}",
        headers=admin,
        json={
            **data,
            "category_id": other,
            "capacity": 7,
            "image_url": "https://images.example.org/sala?size=300",
            "availability": [
                {"day_of_week": 0, "start_time": "10:00", "end_time": "17:00"},
                {"day_of_week": 4, "start_time": "09:30", "end_time": "17:30"},
            ],
        },
    )
    assert changed.status_code == 200
    edited = changed.json()
    assert edited["capacity"] == 7 and edited["category_id"] == other
    assert [window["day_of_week"] for window in edited["availability"]] == [0, 4]
    with Session(engine) as db:
        monday = db.get(ResourceAvailability, monday_id)
        assert monday is not None and monday.start_time.hour == 10

    assert (
        client.post(f"{CATEGORIES}/{category_id}/deactivate", headers=admin).status_code
        == 200
    )
    assert (
        client.put(f"{PATH}/{resource_id}", headers=admin, json=data).status_code == 409
    )
    assert (
        client.post(f"{CATEGORIES}/{other}/deactivate", headers=admin).status_code
        == 409
    )
    assert client.post(PATH, headers=admin, json=data).status_code == 409
    result = client.get(
        PATH,
        headers=admin,
        params={
            "search": "reuniões",
            "category_id": other,
            "page_size": 1,
            "active": True,
        },
    )
    assert result.status_code == 200 and result.json() == {
        "items": [edited],
        "total": 1,
    }
    assert client.get(
        PATH, headers=admin, params={"page": 2, "page_size": 1}
    ).json() == {"items": [], "total": 1}
    disabled = client.post(f"{PATH}/{resource_id}/deactivate", headers=admin)
    assert disabled.status_code == 200 and disabled.json()["is_active"] is False
    assert client.get(detail_path, headers=admin).json() == disabled.json()
    assert (
        client.post(f"{CATEGORIES}/{other}/deactivate", headers=admin).status_code
        == 200
    )
    listed = client.get(PATH, headers=admin, params={"active": False}).json()
    assert listed["items"][0]["category"]["is_active"] is False
    assert listed["items"][0]["availability"] == edited["availability"]


def test_reject_unusable_resource_fields(
    staff: tuple[Engine, TestClient, dict[str, str], dict[str, str]],
) -> None:
    _, client, admin, _ = staff
    category = client.post(CATEGORIES, headers=admin, json={"name": "Equipamentos"})
    data = payload(category.json()["id"])
    window = data["availability"][0]
    invalid: tuple[dict[str, Any], ...] = (
        {"capacity": 0},
        {"capacity": 2.5},
        {"capacity": True},
        {"capacity": "5"},
        {"name": " "},
        {"location": "x" * 256},
        {"image_url": "data:image/svg+xml,test"},
        {"image_url": "//example.org/image.png"},
        {"image_url": "/%2Fexample.org/image.png"},
        {"image_url": "/imagens/arquivo.pdf"},
        {"image_url": "https://user:secret@example.org/image.png"},
        {"slot_interval_minutes": 20},
        {"min_booking_minutes": 0},
        {"min_booking_minutes": 15},
        {"max_booking_minutes": 50},
        {"min_booking_minutes": 120},
        {"is_active": False},
        {"availability": []},
        {"availability": [window, window]},
        {"availability": [{**window, "day_of_week": 7}]},
        {"availability": [{**window, "day_of_week": True}]},
        {"availability": [{**window, "start_time": "19:00"}]},
        {"availability": [{**window, "start_time": window["end_time"]}]},
        {"availability": [{**window, "start_time": "09:00+00:00"}]},
        {"availability": [{**window, "end_time": "24:00"}]},
    )
    for fields in invalid:
        response = client.post(PATH, headers=admin, json={**data, **fields})
        assert response.status_code == 422, list(fields)
    assert client.get(PATH, headers=admin).json() == {"items": [], "total": 0}


def test_resource_creation_serializes_with_category_deactivation(
    staff: tuple[Engine, TestClient, dict[str, str], dict[str, str]],
) -> None:
    engine, client, admin, _ = staff
    category = client.post(CATEGORIES, headers=admin, json={"name": "Concorrência"})
    assert category.status_code == 201
    category_id = category.json()["id"]
    barrier = Barrier(2)

    def create() -> int:
        barrier.wait(timeout=5)
        return int(
            client.post(PATH, headers=admin, json=payload(category_id)).status_code
        )

    def deactivate() -> int:
        barrier.wait(timeout=5)
        return int(
            client.post(
                f"{CATEGORIES}/{category_id}/deactivate", headers=admin
            ).status_code
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        creation = executor.submit(create)
        deactivation = executor.submit(deactivate)
        result = (creation.result(timeout=15), deactivation.result(timeout=15))
    assert result in {(201, 409), (409, 200)}

    rows = client.get(PATH, headers=admin, params={"category_id": category_id}).json()
    with Session(engine) as db:
        stored = db.get(Category, category_id)
        assert stored is not None
        assert stored.is_active == (result[0] == 201)
    assert rows["total"] == int(result[0] == 201)


def test_uploaded_image_is_validated_private_and_preserved_on_edit(
    staff: tuple[Engine, TestClient, dict[str, str], dict[str, str]],
) -> None:
    _, client, admin, collaborator = staff
    category = client.post(CATEGORIES, headers=admin, json={"name": "Imagens"})
    assert category.status_code == 201
    data = payload(category.json()["id"])
    del data["image_url"]
    assert client.post(PATH, headers=admin, json=data).status_code == 422

    with BytesIO() as png:
        Image.new("RGB", (3, 2), "blue").save(png, "PNG")
        original = png.getvalue()
    invalid = client.post(
        PATH,
        headers=admin,
        json={**data, "image_upload": b64encode(b"not an image").decode()},
    )
    assert invalid.status_code == 422
    assert client.get(PATH, headers=admin).json()["total"] == 0

    created = client.post(
        PATH, headers=admin, json={**data, "image_upload": b64encode(original).decode()}
    )
    assert created.status_code == 201
    resource = created.json()
    resource_path = f"{PATH}/{resource['id']}"
    image_url = resource["image_url"]
    assert image_url.startswith(f"{resource_path}/image?v=")
    assert "image_upload" not in resource
    assert client.get(image_url).status_code == 401
    assert client.get(image_url, headers=collaborator).status_code == 403
    fetched = client.get(image_url, headers=admin)
    assert fetched.status_code == 200 and fetched.content == original
    assert fetched.headers["content-type"] == "image/png"
    assert fetched.headers["x-content-type-options"] == "nosniff"
    catalog_path = f"/api/catalog/resources/{resource['id']}"
    detail = client.get(catalog_path, headers=collaborator)
    assert detail.status_code == 200
    catalog_image = detail.json()["image_url"]
    assert catalog_image.startswith(f"{catalog_path}/image?v=")
    assert client.get(catalog_image).status_code == 401
    assert client.get(catalog_image, headers=collaborator).content == original

    edited = client.put(resource_path, headers=admin, json={**data, "capacity": 8})
    assert edited.status_code == 200 and edited.json()["image_url"] == image_url
    assert client.get(image_url, headers=admin).content == original
    failed = client.put(
        resource_path,
        headers=admin,
        json={**data, "capacity": 9, "image_upload": "invalido"},
    )
    assert failed.status_code == 422
    [stored] = client.get(PATH, headers=admin).json()["items"]
    assert stored["capacity"] == 8 and stored["image_url"] == image_url

    with BytesIO() as jpeg:
        Image.new("RGB", (6, 4), "red").save(jpeg, "JPEG")
        replacement = jpeg.getvalue()
    replaced = client.put(
        resource_path,
        headers=admin,
        json={**data, "image_upload": b64encode(replacement).decode()},
    )
    assert replaced.status_code == 200 and replaced.json()["image_url"] != image_url
    latest = client.get(replaced.json()["image_url"], headers=admin)
    assert latest.status_code == 200 and latest.content == replacement
    assert latest.headers["content-type"] == "image/jpeg"
    assert client.post(f"{resource_path}/deactivate", headers=admin).status_code == 200
    assert client.get(catalog_image, headers=collaborator).status_code == 404
