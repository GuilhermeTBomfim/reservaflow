from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from secrets import token_hex
from threading import Barrier

import jwt
import pytest
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Engine, select, update
from sqlalchemy.orm import Session

from app.auth.config import AuthSettings
from app.auth.dependencies import get_auth_settings, get_db
from app.auth.limits import record_attempt
from app.auth.models import RefreshSession
from app.auth.passwords import password_hash
from app.auth.recovery import issue_reset_token
from app.auth.routes import AUTH_PATH, REFRESH_COOKIE
from app.auth.tokens import (
    ACCESS_TTL,
    REFRESH_TTL,
    hash_token,
    issue_access_token,
    read_access_token,
)
from app.main import app
from app.resources.models import Resource
from app.users.identity import Role
from app.users.models import User

ORIGIN = "https://reservas.example.org"
PROHIBITED = "https://outro.example.org"
ORIGIN_HEADER = {"Origin": ORIGIN}


@pytest.fixture
def configured_auth(
    identity_db: tuple[Engine, Config], monkeypatch: pytest.MonkeyPatch
) -> tuple[Engine, AuthSettings]:
    engine, _ = identity_db
    monkeypatch.setenv("RESERVAFLOW_AUTH_JWT_SECRET", token_hex(32))
    monkeypatch.setenv("RESERVAFLOW_AUTH_ALLOWED_ORIGINS", f'["{ORIGIN}"]')
    monkeypatch.setenv("RESERVAFLOW_AUTH_COOKIE_SECURE", "true")
    settings = AuthSettings()

    def test_db() -> Iterator[Session]:
        with Session(engine, expire_on_commit=False) as session:
            yield session

    monkeypatch.setitem(app.dependency_overrides, get_db, test_db)
    monkeypatch.setitem(app.dependency_overrides, get_auth_settings, lambda: settings)
    return engine, settings


def create_account(client: TestClient, email: str) -> str:
    password = token_hex(16)
    response = client.post(
        f"{AUTH_PATH}/register",
        json={
            "email": email,
            "password": password,
            "name": "Pessoa",
            "last_name": "Teste",
        },
    )
    assert response.status_code == 201
    assert response.json()["role"] == "collaborator"
    return password


def bearer(access_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {access_token}"}


def test_registration_and_login(
    configured_auth: tuple[Engine, AuthSettings],
) -> None:
    engine, _ = configured_auth
    with TestClient(app, base_url=ORIGIN) as client:
        password = create_account(client, " Pessoa@Example.org ")
        data = {
            "name": "Pessoa",
            "last_name": "Teste",
            "email": "pessoa@example.org",
            "password": password,
        }
        invalid = client.post(f"{AUTH_PATH}/register", json={**data, "role": "master"})
        assert invalid.status_code == 422 and password not in invalid.text
        too_short = client.post(
            f"{AUTH_PATH}/register", json={**data, "password": "m1ncurt"}
        )
        assert too_short.status_code == 422 and "m1ncurt" not in too_short.text
        assert client.post(f"{AUTH_PATH}/register", json=data).status_code == 409

        with engine.connect() as connection:
            user = connection.execute(select(User)).one()
            assert user.email == "pessoa@example.org"
            assert user.password_hash.startswith("$argon2id$")
            assert password_hash.verify(password, user.password_hash)

        credentials = {"email": "PESSOA@example.org", "password": password}
        missing_origin = client.post(f"{AUTH_PATH}/login", json=credentials)
        assert missing_origin.status_code == 403
        assert "set-cookie" not in missing_origin.headers
        wrong = client.post(
            f"{AUTH_PATH}/login",
            json={**credentials, "password": "x"},
            headers=ORIGIN_HEADER,
        )
        missing = client.post(
            f"{AUTH_PATH}/login",
            json={**credentials, "email": "unknown@example.org"},
            headers=ORIGIN_HEADER,
        )
        assert (
            wrong.status_code == missing.status_code == 401
            and wrong.json() == missing.json()
        )
        login = client.post(
            f"{AUTH_PATH}/login", json=credentials, headers=ORIGIN_HEADER
        )
        assert login.status_code == 200
        assert login.json().keys() == {"access_token", "token_type"}
        assert login.headers["Cache-Control"] == "no-store"
        assert (
            client.get(
                f"{AUTH_PATH}/me", headers=bearer(login.json()["access_token"])
            ).json()["role"]
            == "collaborator"
        )

        with engine.begin() as connection:
            connection.execute(update(User).values(is_active=False))
        assert client.post(f"{AUTH_PATH}/register", json=data).status_code == 409
        assert (
            client.post(
                f"{AUTH_PATH}/login", json=credentials, headers=ORIGIN_HEADER
            ).status_code
            == 401
        )
        assert (
            client.get(
                f"{AUTH_PATH}/me", headers=bearer(login.json()["access_token"])
            ).status_code
            == 401
        )
        assert (
            client.post(f"{AUTH_PATH}/refresh", headers=ORIGIN_HEADER).status_code
            == 401
        )


def test_rotation_race_preserves_winner_and_logout_revokes(
    configured_auth: tuple[Engine, AuthSettings],
) -> None:
    engine, settings = configured_auth
    key = settings.jwt_secret.get_secret_value()
    with TestClient(app, base_url=ORIGIN) as client:
        email = "race@example.org"
        password = create_account(client, email)
        login = client.post(
            f"{AUTH_PATH}/login",
            json={"email": email, "password": password},
            headers=ORIGIN_HEADER,
        )
        assert login.status_code == 200
        cookie_header = login.headers["set-cookie"].lower()
        assert all(
            flag in cookie_header
            for flag in (
                "httponly",
                "secure",
                "samesite=lax",
                "path=/api/auth",
                "max-age=604800",
            )
        )
        previous_cookie = login.cookies[REFRESH_COOKIE]
        previous_access = login.json()["access_token"]
        assert previous_cookie not in login.text
        claims = jwt.decode(
            previous_access, key, algorithms=["HS256"], audience="reservaflow-api"
        )
        assert claims["exp"] - claims["iat"] == ACCESS_TTL.total_seconds()
        assert set(claims) == {"iss", "aud", "sub", "sid", "iat", "exp"}
        user_id, session_id = read_access_token(previous_access, key)

        with engine.connect() as connection:
            row = connection.execute(select(RefreshSession)).one()
            assert row.token_hash == hash_token(previous_cookie)
            assert row.session_id == session_id
            assert abs((row.expires_at - row.created_at) - REFRESH_TTL) < timedelta(
                seconds=5
            )

        for endpoint in ("refresh", "logout"):
            denied = client.post(
                f"{AUTH_PATH}/{endpoint}", headers={"Origin": PROHIBITED}
            )
            assert denied.status_code == 403 and "set-cookie" not in denied.headers

        barrier = Barrier(2)

        def renew() -> tuple[int, str | None, str | None]:
            with TestClient(app, base_url=ORIGIN) as competing_client:
                barrier.wait(timeout=5)
                reply = competing_client.post(
                    f"{AUTH_PATH}/refresh",
                    headers={
                        **ORIGIN_HEADER,
                        "Cookie": f"{REFRESH_COOKIE}={previous_cookie}",
                    },
                )
                if reply.status_code == 401:
                    assert "set-cookie" not in reply.headers
                    return reply.status_code, None, None
                return (
                    reply.status_code,
                    reply.cookies[REFRESH_COOKIE],
                    reply.json()["access_token"],
                )

        with ThreadPoolExecutor(max_workers=2) as pool:
            first, second = pool.submit(renew), pool.submit(renew)
            results = sorted([first.result(), second.result()])
        assert [result[0] for result in results] == [200, 401]
        _, new_cookie, access = results[0]
        assert isinstance(new_cookie, str) and isinstance(access, str)
        assert new_cookie != previous_cookie
        assert read_access_token(access, key) == (user_id, session_id)
        with engine.connect() as connection:
            row = connection.execute(select(RefreshSession)).one()
            assert row.token_hash == hash_token(new_cookie)
            assert row.session_id == session_id and row.revoked_at is None

        assert client.get(f"{AUTH_PATH}/me", headers=bearer(access)).status_code == 200
        expired = issue_access_token(
            key, user_id, session_id, datetime.now(UTC) - ACCESS_TTL
        )
        assert client.get(f"{AUTH_PATH}/me", headers=bearer(expired)).status_code == 401
        logout = client.post(
            f"{AUTH_PATH}/logout",
            headers={**ORIGIN_HEADER, "Cookie": f"{REFRESH_COOKIE}={new_cookie}"},
        )
        assert logout.status_code == 204
        assert "Max-Age=0" in logout.headers["set-cookie"]
        for token in (previous_access, access):
            assert (
                client.get(f"{AUTH_PATH}/me", headers=bearer(token)).status_code == 401
            )
        assert (
            client.post(f"{AUTH_PATH}/refresh", headers=ORIGIN_HEADER).status_code
            == 401
        )
        with engine.connect() as connection:
            assert (
                connection.execute(select(RefreshSession)).one().revoked_at is not None
            )


def test_protected_routes_apply_current_database_role(
    configured_auth: tuple[Engine, AuthSettings],
) -> None:
    engine, _ = configured_auth
    endpoint = f"{AUTH_PATH}/admin-access"
    with TestClient(app, base_url=ORIGIN) as client:
        email = "role@example.org"
        password = create_account(client, email)
        reply = client.post(
            f"{AUTH_PATH}/login",
            json={"email": email, "password": password},
            headers=ORIGIN_HEADER,
        )
        headers = bearer(reply.json()["access_token"])
        assert client.get(endpoint).status_code == 401
        assert client.get(endpoint, headers=headers).status_code == 403

        with engine.begin() as connection:
            connection.execute(update(User).values(role=Role.ADMIN))
        assert client.get(endpoint, headers=headers).status_code == 204

        with engine.begin() as connection:
            connection.execute(
                update(RefreshSession).values(expires_at=datetime.now(UTC))
            )
        assert client.get(endpoint, headers=headers).status_code == 401
        assert (
            client.post(f"{AUTH_PATH}/refresh", headers=ORIGIN_HEADER).status_code
            == 401
        )


def test_login_rate_limit_response(
    configured_auth: tuple[Engine, AuthSettings],
) -> None:
    _, settings = configured_auth
    settings.login_limit = 2
    with TestClient(app, base_url=ORIGIN) as client:
        credentials = {"email": "unregistered@example.org", "password": "incorrect"}
        for _ in range(settings.login_limit):
            assert (
                client.post(
                    f"{AUTH_PATH}/login", headers=ORIGIN_HEADER, json=credentials
                ).status_code
                == 401
            )
        limited = client.post(
            f"{AUTH_PATH}/login", headers=ORIGIN_HEADER, json=credentials
        )
        assert limited.status_code == 429
        assert 0 < int(limited.headers["Retry-After"]) <= settings.login_window_seconds


def test_rate_limit_buckets_are_independent_and_reset(
    configured_auth: tuple[Engine, AuthSettings],
) -> None:
    engine, settings = configured_auth
    key = settings.jwt_secret.get_secret_value()
    now = datetime.now(UTC)

    def attempt(email: str, ip: str, at: datetime = now) -> int:
        with Session(engine) as db:
            return record_attempt(
                db,
                action="login",
                email=email,
                client_ip=ip,
                key=key,
                limit=2,
                window_seconds=900,
                now=at,
            )

    assert attempt("one@example.org", "192.0.2.1") == 0
    assert attempt("one@example.org", "192.0.2.2") == 0
    assert attempt("one@example.org", "192.0.2.3") == 900
    assert attempt("two@example.org", "192.0.2.1") == 0
    assert attempt("three@example.org", "192.0.2.1") == 900
    assert attempt("one@example.org", "192.0.2.1", now + timedelta(seconds=900)) == 0


def test_master_manages_administrators_and_revokes_access(
    configured_auth: tuple[Engine, AuthSettings],
) -> None:
    engine, _ = configured_auth
    master_password = token_hex(16)
    admin_password = token_hex(16)
    with Session(engine, expire_on_commit=False) as db, db.begin():
        master = User(
            name="ReservaFlow",
            last_name="Master",
            email="master@example.org",
            role=Role.MASTER,
            password_hash=password_hash.hash(master_password),
        )
        db.add(master)
        db.flush()
        master_id = master.id

    path = "/api/admin/administrators"
    payload = {
        "name": " Alice ",
        "last_name": " Lima ",
        "email": " ALICE@example.org ",
        "password": admin_password,
    }
    with (
        TestClient(app, base_url=ORIGIN) as client,
        TestClient(app, base_url=ORIGIN) as administrator,
    ):
        login = client.post(
            f"{AUTH_PATH}/login",
            headers=ORIGIN_HEADER,
            json={"email": "master@example.org", "password": master_password},
        )
        assert login.status_code == 200
        headers = bearer(login.json()["access_token"])
        assert client.get(path).status_code == 401
        assert client.get(path, headers=headers).json() == {"items": [], "total": 0}
        assert (
            client.post(
                path, headers=headers, json={**payload, "role": "master"}
            ).status_code
            == 422
        )
        created = client.post(path, headers=headers, json=payload)
        assert created.status_code == 201
        admin = created.json()
        admin_id = admin["id"]
        assert admin == {
            "id": admin_id,
            "name": "Alice",
            "last_name": "Lima",
            "email": "alice@example.org",
            "role": "admin",
            "is_active": True,
        }
        assert client.post(path, headers=headers, json=payload).status_code == 409
        assert (
            client.post(
                path, headers=headers, json={**payload, "email": "alice2@example.org"}
            ).status_code
            == 201
        )
        for page, expected in ((1, 1), (2, 1), (3, 0)):
            result = client.get(
                path,
                headers=headers,
                params={
                    "search": "ALICE LIMA",
                    "active": True,
                    "page_size": 1,
                    "page": page,
                },
            ).json()
            assert result["total"] == 2 and len(result["items"]) == expected

        identity = {"name": "Ana", "last_name": "Lima", "email": "ana@example.org"}
        assert (
            client.put(
                f"{path}/{master_id}", headers=headers, json=identity
            ).status_code
            == 404
        )
        assert (
            client.post(f"{path}/{master_id}/deactivate", headers=headers).status_code
            == 404
        )
        edited = client.put(f"{path}/{admin_id}", headers=headers, json=identity)
        assert edited.status_code == 200 and edited.json()["email"] == "ana@example.org"
        assert (
            client.put(
                f"{path}/{admin_id}",
                headers=headers,
                json={**identity, "email": "alice2@example.org"},
            ).status_code
            == 409
        )

        collaborator_password = create_account(client, "colaborador@example.org")
        denied_headers = []
        for email, password in (
            ("ana@example.org", admin_password),
            ("colaborador@example.org", collaborator_password),
        ):
            user_login = administrator.post(
                f"{AUTH_PATH}/login",
                headers=ORIGIN_HEADER,
                json={"email": email, "password": password},
            )
            assert user_login.status_code == 200
            denied = bearer(user_login.json()["access_token"])
            denied_headers.append(denied)
            assert client.get(path, headers=denied).status_code == 403
            assert client.post(path, headers=denied, json=payload).status_code == 403
            assert (
                client.put(
                    f"{path}/{admin_id}", headers=denied, json=identity
                ).status_code
                == 403
            )
            assert (
                client.post(f"{path}/{admin_id}/deactivate", headers=denied).status_code
                == 403
            )

        for _ in range(2):
            result = client.post(f"{path}/{admin_id}/deactivate", headers=headers)
            assert result.status_code == 200 and result.json()["is_active"] is False
        assert (
            client.get(f"{AUTH_PATH}/me", headers=denied_headers[0]).status_code == 401
        )
        assert (
            client.get(f"{AUTH_PATH}/me", headers=denied_headers[1]).status_code == 200
        )
        assert (
            client.post(
                path, headers=headers, json={**payload, "email": "ana@example.org"}
            ).status_code
            == 409
        )
        filtered = client.get(path, headers=headers, params={"active": False}).json()
        assert filtered["total"] == 1 and filtered["items"][0]["id"] == admin_id

    with Session(engine) as db:
        stored_master = db.get(User, master_id)
        stored_admin = db.get(User, admin_id)
        assert (
            stored_master
            and stored_master.is_active
            and stored_master.role == Role.MASTER
        )
        assert (
            stored_admin
            and not stored_admin.is_active
            and stored_admin.role == Role.ADMIN
        )
        sessions = list(
            db.scalars(select(RefreshSession).where(RefreshSession.user_id == admin_id))
        )
        assert sessions and all(session.revoked_at is not None for session in sessions)


@pytest.mark.parametrize("role", list(Role))
def test_users_edit_only_their_own_profile_with_current_password(
    configured_auth: tuple[Engine, AuthSettings], role: Role
) -> None:
    engine, _ = configured_auth
    old_password, new_password = token_hex(16), token_hex(16)
    original_email = "perfil@example.org"
    with Session(engine) as db:
        with db.begin():
            user = User(
                name="Perfil",
                last_name="Teste",
                email=original_email,
                role=role,
                password_hash=password_hash.hash(old_password),
            )
            db.add(user)
            db.add(
                User(
                    name="Outro",
                    last_name="Cadastro",
                    email="inativo@example.org",
                    role=Role.COLLABORATOR,
                    is_active=False,
                    password_hash=password_hash.hash(token_hex(16)),
                )
            )
        recovery_token = issue_reset_token(db, original_email, datetime.now(UTC))
    assert recovery_token is not None

    with TestClient(app, base_url=ORIGIN) as client:
        login = client.post(
            f"{AUTH_PATH}/login",
            headers=ORIGIN_HEADER,
            json={"email": original_email, "password": old_password},
        )
        assert login.status_code == 200
        headers = bearer(login.json()["access_token"])
        path = "/api/users/me"
        identity = {
            "name": " Nome ",
            "last_name": " Atualizado ",
            "email": " Perfil@Example.org ",
        }
        assert client.put(path, json=identity).status_code == 401
        for extra in ({"role": "master"}, {"id": 1}, {"is_active": False}):
            assert (
                client.put(
                    path, headers=headers, json={**identity, **extra}
                ).status_code
                == 422
            )
        changed_name = client.put(path, headers=headers, json=identity)
        assert changed_name.status_code == 200
        assert changed_name.headers["Cache-Control"] == "no-store"
        assert changed_name.json() == {
            "id": changed_name.json()["id"],
            "name": "Nome",
            "last_name": "Atualizado",
            "email": original_email,
            "role": role.value,
        }

        changed_email = {**identity, "email": "novo@example.org", "name": "Outro nome"}
        for patch in (
            changed_email,
            {**identity, "new_password": new_password},
            {**changed_email, "current_password": token_hex(16)},
        ):
            assert client.put(path, headers=headers, json=patch).status_code == 403
        assert (
            client.get(f"{AUTH_PATH}/me", headers=headers).json() == changed_name.json()
        )
        assert (
            client.put(
                path,
                headers=headers,
                json={
                    **identity,
                    "email": "inativo@example.org",
                    "current_password": old_password,
                },
            ).status_code
            == 409
        )

        email_response = client.put(
            path,
            headers=headers,
            json={**changed_email, "current_password": old_password},
        )
        assert (
            email_response.status_code == 200
            and email_response.json()["email"] == "novo@example.org"
        )
        assert email_response.json()["role"] == role.value
        assert (
            client.post(
                f"{AUTH_PATH}/password-reset",
                json={"token": recovery_token, "password": token_hex(16)},
            ).status_code
            == 400
        )

        password_response = client.put(
            path,
            headers=headers,
            json={
                **changed_email,
                "current_password": old_password,
                "new_password": new_password,
            },
        )
        assert password_response.status_code == 200
        assert password_response.json() == email_response.json()
        for email, password in (
            (original_email, old_password),
            ("novo@example.org", old_password),
        ):
            assert (
                client.post(
                    f"{AUTH_PATH}/login",
                    headers=ORIGIN_HEADER,
                    json={"email": email, "password": password},
                ).status_code
                == 401
            )
        assert (
            client.post(
                f"{AUTH_PATH}/login",
                headers=ORIGIN_HEADER,
                json={"email": "novo@example.org", "password": new_password},
            ).status_code
            == 200
        )


@pytest.mark.parametrize("manager_role", [Role.MASTER, Role.ADMIN])
def test_staff_manage_collaborators_without_crossing_role_boundaries(
    configured_auth: tuple[Engine, AuthSettings], manager_role: Role
) -> None:
    engine, _ = configured_auth
    manager_password = token_hex(16)
    staff_email = "gestor@example.org"
    with Session(engine, expire_on_commit=False) as db, db.begin():
        manager = User(
            name="Pessoa",
            last_name="Gestora",
            email=staff_email,
            role=manager_role,
            password_hash=password_hash.hash(manager_password),
        )
        db.add(manager)
        db.flush()
        manager_id = manager.id

    path = "/api/admin/collaborators"
    email = "colaboradora@example.org"
    password = token_hex(16)
    identity = {"name": "Ana", "last_name": "Lima", "email": email}
    payload = {**identity, "password": password}
    with TestClient(app, base_url=ORIGIN) as client:

        def login(email: str, password: str) -> dict[str, str]:
            response = client.post(
                f"{AUTH_PATH}/login",
                headers=ORIGIN_HEADER,
                json={"email": email, "password": password},
            )
            assert response.status_code == 200
            return bearer(response.json()["access_token"])

        headers = login(staff_email, manager_password)
        assert (
            client.post(
                path, headers=headers, json={**payload, "role": "admin"}
            ).status_code
            == 422
        )
        result = client.post(path, headers=headers, json=payload)
        assert result.status_code == 201 and result.json()["role"] == "collaborator"
        target = result.json()["id"]
        assert (
            client.put(
                f"{path}/{manager_id}", headers=headers, json=identity
            ).status_code
            == 404
        )
        assert (
            client.post(f"{path}/{manager_id}/deactivate", headers=headers).status_code
            == 404
        )

        collaborator = login(email, password)
        assert client.get(path, headers=collaborator).status_code == 403
        assert client.post(path, headers=collaborator, json=payload).status_code == 403
        assert (
            client.put(
                f"{path}/{target}", headers=collaborator, json=identity
            ).status_code
            == 403
        )
        assert (
            client.post(f"{path}/{target}/deactivate", headers=collaborator).status_code
            == 403
        )
        edited = client.put(
            f"{path}/{target}", headers=headers, json={**identity, "last_name": "Rocha"}
        )
        assert edited.status_code == 200 and edited.json()["last_name"] == "Rocha"
        result = client.get(
            path, headers=headers, params={"search": "ANA ROCHA", "active": True}
        )
        assert result.json()["items"] == [edited.json()]

        disabled = client.post(f"{path}/{target}/deactivate", headers=headers)
        assert disabled.status_code == 200 and disabled.json()["is_active"] is False
        assert client.get(f"{AUTH_PATH}/me", headers=collaborator).status_code == 401
        assert (
            client.post(f"{AUTH_PATH}/refresh", headers=ORIGIN_HEADER).status_code
            == 401
        )
        assert client.post(path, headers=headers, json=payload).status_code == 409
        assert client.get(path, headers=headers, params={"active": False}).json()[
            "items"
        ] == [disabled.json()]

    with Session(engine) as db:
        user = db.get(User, target)
        assert user and not user.is_active and user.role == Role.COLLABORATOR
        session = db.scalar(
            select(RefreshSession).where(RefreshSession.user_id == target)
        )
        assert session and session.revoked_at is not None


def test_categories_preserve_accents_and_guard_active_resources(
    configured_auth: tuple[Engine, AuthSettings],
) -> None:
    engine, _ = configured_auth
    password = token_hex(16)
    email = "gestao@example.org"
    with Session(engine) as db, db.begin():
        db.add(
            User(
                name="Pessoa",
                last_name="Gestora",
                email=email,
                role=Role.ADMIN,
                password_hash=password_hash.hash(password),
            )
        )

    path = "/api/admin/categories"
    with TestClient(app, base_url=ORIGIN) as client:
        login = client.post(
            f"{AUTH_PATH}/login",
            headers=ORIGIN_HEADER,
            json={"email": email, "password": password},
        )
        assert login.status_code == 200
        headers = bearer(login.json()["access_token"])
        assert client.get(path).status_code == 401
        collaborator_password = create_account(client, "outra-pessoa@example.org")
        login_collaborator = client.post(
            f"{AUTH_PATH}/login",
            headers=ORIGIN_HEADER,
            json={
                "email": "outra-pessoa@example.org",
                "password": collaborator_password,
            },
        )
        assert login_collaborator.status_code == 200
        denied = bearer(login_collaborator.json()["access_token"])
        assert client.get(path, headers=denied).status_code == 403
        assert (
            client.post(path, headers=denied, json={"name": "Salas"}).status_code == 403
        )

        first = client.post(path, headers=headers, json={"name": " Áudio "})
        assert first.status_code == 201 and first.json()["name"] == "Áudio"
        target = first.json()["id"]
        assert (
            client.post(path, headers=headers, json={"name": "áUDIO"}).status_code
            == 409
        )
        second = client.post(path, headers=headers, json={"name": "Audio"})
        assert second.status_code == 201
        assert (
            client.put(
                f"{path}/{second.json()['id']}", headers=headers, json={"name": "ÁUDIO"}
            ).status_code
            == 409
        )
        changed = client.put(
            f"{path}/{target}", headers=headers, json={"name": "Áudio e vídeo"}
        )
        assert changed.status_code == 200
        filtered = client.get(path, headers=headers, params={"search": "ÁUDIO"}).json()
        assert filtered == {"items": [changed.json()], "total": 1}
        for page in (1, 2):
            result = client.get(
                path,
                headers=headers,
                params={"search": "udio", "page_size": 1, "page": page},
            ).json()
            assert result["total"] == 2 and len(result["items"]) == 1

        with Session(engine, expire_on_commit=False) as db, db.begin():
            resource = Resource(
                category_id=target,
                name="Projetor",
                location="Térreo",
                capacity=1,
                image_url="/imagens/projetor.png",
                min_booking_minutes=30,
                max_booking_minutes=60,
                slot_interval_minutes=30,
            )
            db.add(resource)
            db.flush()
            resource_id = resource.id

        blocked = client.post(f"{path}/{target}/deactivate", headers=headers)
        assert blocked.status_code == 409
        assert client.get(path, headers=headers, params={"search": "Áudio"}).json()[
            "items"
        ][0]["is_active"]
        with Session(engine) as db, db.begin():
            db.execute(
                update(Resource)
                .where(Resource.id == resource_id)
                .values(is_active=False)
            )
        inactive = client.post(f"{path}/{target}/deactivate", headers=headers)
        assert inactive.status_code == 200 and inactive.json()["is_active"] is False
        assert (
            client.post(f"{path}/{target}/deactivate", headers=headers).status_code
            == 200
        )
        assert (
            client.post(
                path, headers=headers, json={"name": " ÁUDIO E VÍDEO "}
            ).status_code
            == 409
        )
        result = client.get(path, headers=headers, params={"active": False}).json()
        assert result == {"items": [inactive.json()], "total": 1}
        with Session(engine) as db:
            stored = db.get(Resource, resource_id)
            assert (
                stored is not None
                and stored.category_id == target
                and not stored.is_active
            )
