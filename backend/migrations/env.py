from alembic import context
from sqlalchemy import Connection

from app.database import make_engine
from app.settings import Settings


def run_migrations(connection: Connection) -> None:
    context.configure(connection=connection)
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    context.configure(url=Settings().database_url(), literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    existing_connection = context.config.attributes.get("connection")
    if existing_connection is not None:
        run_migrations(existing_connection)
    else:
        engine = make_engine()
        try:
            with engine.connect() as connection:
                run_migrations(connection)
        finally:
            engine.dispose()
