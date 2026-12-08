import os
from collections.abc import Iterator
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, create_engine
from sqlalchemy.schema import CreateSchema, DropSchema

from app.settings import Settings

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
