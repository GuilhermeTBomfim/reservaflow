import os
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from secrets import token_hex
from threading import Barrier
from time import monotonic, sleep

import httpx
import pytest
from alembic.config import Config
from sqlalchemy import Engine, event, select
from sqlalchemy.orm import Session

from app.auth.models import PasswordResetToken, RefreshSession
from app.auth.passwords import password_hash
from app.auth.recovery import InvalidResetToken, issue_reset_token, reset_password
from app.auth.sessions import (
    InvalidSession,
    active_user,
    register_collaborator,
    start_session,
)
from app.auth.tokens import hash_token
from app.users.administration import create_managed_user, edit_managed_user
from app.users.identity import Role
from app.users.models import User

EMAIL = "recovery@example.org"
AUTH_PATH = "/api/auth"


@pytest.mark.parametrize("role", [Role.ADMIN, Role.COLLABORATOR])
def test_managed_email_change_invalidates_pending_recovery(
    identity_db: tuple[Engine, Config], role: Role
) -> None:
    engine, _ = identity_db
    now = datetime.now(UTC)
    new_email = "changed@example.org"
    with Session(engine, expire_on_commit=False) as db:
        user = create_managed_user(
            db,
            name="Conta",
            last_name="Teste",
            email=EMAIL,
            role=role,
            password=token_hex(16),
        )
        assert issue_reset_token(db, EMAIL, now) is not None
        edit_managed_user(
            db, user.id, role=role, name="Nome", last_name="Teste", email=EMAIL
        )
        with db.begin():
            assert db.scalars(select(PasswordResetToken)).one().used_at is None

        edit_managed_user(
            db, user.id, role=role, name="Nome", last_name="Teste", email=new_email
        )
        with db.begin():
            assert db.scalars(select(PasswordResetToken)).one().used_at is not None
        assert issue_reset_token(db, EMAIL, now) is None
        assert issue_reset_token(db, new_email, now) is not None


def test_reset_race_consumes_one_token_and_revokes_every_session(
    identity_db: tuple[Engine, Config],
) -> None:
    engine, _ = identity_db
    now = datetime.now(UTC)
    old_password = token_hex(16)
    with Session(engine, expire_on_commit=False) as db:
        register_collaborator(
            db, name="Conta", last_name="Teste", email=EMAIL, password=old_password
        )
        sessions = [start_session(db, EMAIL, old_password, now) for _ in range(2)]
        token = issue_reset_token(db, EMAIL, now)
        alternate = issue_reset_token(db, EMAIL, now)
        assert token is not None and alternate is not None
        with db.begin():
            saved = db.scalars(select(PasswordResetToken)).all()
            assert {row.token_hash for row in saved} == {
                hash_token(token),
                hash_token(alternate),
            }
            assert all(
                row.expires_at - row.created_at == timedelta(hours=1) for row in saved
            )

    barrier = Barrier(2)
    contenders = [token_hex(16), token_hex(16)]

    def redeem(password: str) -> bool:
        with Session(engine) as db:
            barrier.wait(timeout=5)
            try:
                reset_password(db, token, password, now + timedelta(minutes=1))
            except InvalidResetToken:
                return False
            return True

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(redeem, contenders))
    assert results.count(True) == 1
    winner = contenders[results.index(True)]
    with Session(engine, expire_on_commit=False) as db:
        with db.begin():
            assert all(db.scalars(select(RefreshSession.revoked_at)).all())
            stored_hash = db.scalars(select(User.password_hash)).one()
            assert stored_hash.startswith("$argon2id$")
            assert password_hash.verify(winner, stored_hash)
        for session in sessions:
            with pytest.raises(InvalidSession):
                active_user(
                    db, session.user_id, session.session_id, now + timedelta(minutes=2)
                )
        for consumed_token in (token, alternate):
            with pytest.raises(InvalidResetToken):
                reset_password(
                    db, consumed_token, old_password, now + timedelta(minutes=2)
                )
        with pytest.raises(InvalidSession):
            start_session(db, EMAIL, old_password, now + timedelta(minutes=2))
        start_session(db, EMAIL, winner, now + timedelta(minutes=2))


def test_reset_rejects_exact_expiry_and_rolls_back_when_revocation_fails(
    identity_db: tuple[Engine, Config],
) -> None:
    engine, _ = identity_db
    now = datetime.now(UTC)
    initial = token_hex(16)
    changed = token_hex(16)
    with Session(engine, expire_on_commit=False) as db:
        account = register_collaborator(
            db, name="Conta", last_name="Teste", email=EMAIL, password=initial
        )
        stored_hash = account.password_hash
        start_session(db, EMAIL, initial, now)
        token = issue_reset_token(db, EMAIL, now)
        assert token is not None
        with pytest.raises(InvalidResetToken):
            reset_password(db, token, changed, now + timedelta(hours=1))

        def fail_revocation(*args: object) -> None:
            if isinstance(args[2], str) and args[2].startswith("UPDATE refresh_tokens"):
                raise RuntimeError("Falha simulada na gravação da revogação.")

        event.listen(engine, "before_cursor_execute", fail_revocation)
        try:
            with pytest.raises(RuntimeError, match="Falha simulada"):
                reset_password(db, token, changed, now + timedelta(minutes=59))
        finally:
            event.remove(engine, "before_cursor_execute", fail_revocation)

        with db.begin():
            assert db.scalars(select(PasswordResetToken.used_at)).one() is None
            assert db.scalars(select(RefreshSession.revoked_at)).one() is None
            assert db.scalars(select(User.password_hash)).one() == stored_hash
        reset_password(db, token, changed, now + timedelta(minutes=59))


def test_recovery_through_proxy_and_mailpit() -> None:
    stack_url = os.environ.get("RESERVAFLOW_TEST_STACK_URL")
    mailpit_url = os.environ.get("RESERVAFLOW_TEST_MAILPIT_URL")
    if not stack_url or not mailpit_url:
        pytest.skip("Use make test-e2e para testar a entrega real no Mailpit.")
    password = token_hex(16)
    with (
        httpx.Client(base_url=stack_url) as api,
        httpx.Client(base_url=mailpit_url) as inbox,
    ):
        assert (
            api.post(
                f"{AUTH_PATH}/register",
                json={
                    "email": EMAIL,
                    "name": "Conta",
                    "last_name": "Teste",
                    "password": password,
                },
            ).status_code
            == 201
        )

        unknown = api.post(
            f"{AUTH_PATH}/password-recovery", json={"email": "unknown@example.org"}
        )
        known = api.post(f"{AUTH_PATH}/password-recovery", json={"email": EMAIL})
        assert known.status_code == unknown.status_code == 202
        assert known.json() == unknown.json()

        deadline = monotonic() + 5
        while (
            plain := inbox.get("/view/latest.txt")
        ).status_code == 404 and monotonic() < deadline:
            sleep(0.1)
        assert plain.status_code == 200
        html = inbox.get("/view/latest.html")
        assert html.status_code == 200
        public_url = re.escape(os.environ["RESERVAFLOW_PUBLIC_URL"])
        link = re.search(
            rf"{public_url}/redefinir-senha#token=([\w-]{{43}})", plain.text
        )
        assert link is not None
        assert link.group(0) in html.text
        token = link.group(1)
        assert token not in known.text

        short = api.post(
            f"{AUTH_PATH}/password-reset", json={"token": token, "password": "curta"}
        )
        assert short.status_code == 422 and token not in short.text
        update = {"token": token, "password": token_hex(16)}
        assert api.post(f"{AUTH_PATH}/password-reset", json=update).status_code == 204
        assert api.post(f"{AUTH_PATH}/password-reset", json=update).status_code == 400

        # The two initial requests counted for IP, regardless of account existence.
        for index in range(3):
            reply = api.post(
                f"{AUTH_PATH}/password-recovery",
                json={"email": f"unknown{index}@example.org"},
            )
            assert reply.status_code == 202 and reply.json() == known.json()
        limited = api.post(
            f"{AUTH_PATH}/password-recovery", json={"email": "unknown4@example.org"}
        )
        assert limited.status_code == 429
        assert 0 < int(limited.headers["Retry-After"]) <= 3600
        assert inbox.get("/api/v1/messages").json()["total"] == 1
