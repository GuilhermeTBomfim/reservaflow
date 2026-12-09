import os
from collections.abc import Iterator
from pathlib import Path
from secrets import token_hex
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateSchema, DropSchema

from app.auth.config import AuthSettings
from app.auth.dependencies import get_auth_settings, get_db
from app.main import app
from app.settings import Settings

ORIGIN = "https://reservas.example.org"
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
