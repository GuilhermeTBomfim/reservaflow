import os
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from pydantic import ValidationError
from sqlalchemy import Engine, create_engine, delete, insert, inspect, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.schema import CreateSchema, DropSchema

from app.auth.bootstrap import MasterConflictError, MasterSettings, bootstrap_master
from app.auth.passwords import password_hash
from app.settings import Settings
from app.users.identity import Role
from app.users.models import User

BACKEND = Path(__file__).resolve().parents[1]


@pytest.fixture
def identity_db() -> Iterator[tuple[Engine, Config]]:
    if os.environ.get("RESERVAFLOW_TEST_POSTGRES") != "1":
        pytest.skip(
            "Use make test-e2e para executar os testes com PostgreSQL descartável."
        )

    schema = f"identity_test_{uuid4().hex}"
    url = Settings().database_url()
    admin = create_engine(url, hide_parameters=True)
    engine = create_engine(
        url, connect_args={"options": f"-csearch_path={schema}"}, hide_parameters=True
    )
    config = Config(str(BACKEND / "alembic.ini"))

    with admin.begin() as connection:
        connection.execute(CreateSchema(schema))
    try:
        with engine.connect() as connection:
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
            yield engine, config
    finally:
        engine.dispose()
        with admin.begin() as connection:
            connection.execute(DropSchema(schema, cascade=True))
        admin.dispose()


def master_settings(
    monkeypatch: pytest.MonkeyPatch, email: str = " Master@Example.org "
) -> MasterSettings:
    monkeypatch.setenv("RESERVAFLOW_MASTER_NAME", "Conta")
    monkeypatch.setenv("RESERVAFLOW_MASTER_LAST_NAME", "Teste")
    monkeypatch.setenv("RESERVAFLOW_MASTER_EMAIL", email)
    monkeypatch.setenv("RESERVAFLOW_MASTER_PASSWORD", uuid4().hex)
    return MasterSettings()


def test_bootstrap_requires_valid_configuration(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    master_settings(monkeypatch)
    monkeypatch.setenv("RESERVAFLOW_MASTER_PASSWORD", "short")
    with pytest.raises(ValidationError) as exc:
        MasterSettings()
    assert "short" not in str(exc.value)


def test_migrate_reverse_and_reapply(identity_db: tuple[Engine, Config]) -> None:
    engine, config = identity_db
    tables = {"alembic_version", "users", "refresh_tokens", "password_reset_tokens"}
    assert set(inspect(engine).get_table_names()) == tables
    command.downgrade(config, "base")
    assert set(inspect(engine).get_table_names()) == {"alembic_version"}
    command.upgrade(config, "head")
    assert set(inspect(engine).get_table_names()) == tables


def test_bootstrap_preserves_existing_and_detects_conflicts(
    identity_db: tuple[Engine, Config], monkeypatch: pytest.MonkeyPatch
) -> None:
    engine, _ = identity_db
    config = master_settings(monkeypatch)
    with ThreadPoolExecutor(max_workers=2) as pool:
        attempts = [pool.submit(bootstrap_master, engine, config) for _ in range(2)]
        assert sorted(attempt.result() for attempt in attempts) == [False, True]

    same_email = master_settings(monkeypatch, "master@example.org")
    with engine.connect() as connection:
        before = connection.execute(select(User)).one()
        assert before.email == "master@example.org"
        assert before.is_active
        assert before.role == Role.MASTER
        assert before.password_hash.startswith("$argon2id$")
        assert password_hash.verify(
            config.password.get_secret_value(), before.password_hash
        )

    assert not bootstrap_master(engine, same_email)
    with pytest.raises(MasterConflictError):
        bootstrap_master(engine, master_settings(monkeypatch, "other@example.org"))

    with engine.connect() as connection:
        assert connection.execute(select(User)).one() == before


def test_bootstrap_rejects_email_owned_by_inactive_user(
    identity_db: tuple[Engine, Config], monkeypatch: pytest.MonkeyPatch
) -> None:
    engine, _ = identity_db
    account = insert(User).values(
        name="Conta",
        last_name="Teste",
        email="master@example.org",
        password_hash="test-fixture",
        role=Role.COLLABORATOR,
        is_active=False,
    )
    with engine.begin() as connection:
        connection.execute(account)

    with pytest.raises(MasterConflictError):
        bootstrap_master(engine, master_settings(monkeypatch))

    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(account.values(is_active=True))
    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(account.values(email="MASTER@EXAMPLE.ORG"))

    with engine.connect() as connection:
        user = connection.execute(select(User)).one()
        assert user.role == Role.COLLABORATOR
        assert not user.is_active


def test_database_protects_master(
    identity_db: tuple[Engine, Config], monkeypatch: pytest.MonkeyPatch
) -> None:
    engine, _ = identity_db
    bootstrap_master(engine, master_settings(monkeypatch))
    another_master = insert(User).values(
        name="Conta",
        last_name="Teste",
        email="other@example.org",
        password_hash="test-fixture",
        role=Role.MASTER,
    )
    forbidden = [
        another_master,
        update(User).values(is_active=False),
        update(User).values(role=Role.ADMIN),
        delete(User),
    ]
    for statement in forbidden:
        with pytest.raises(IntegrityError), engine.begin() as connection:
            connection.execute(statement)
