from sqlalchemy import Engine, create_engine
from sqlalchemy.pool import NullPool

from app.settings import Settings


def make_engine() -> Engine:
    return create_engine(
        Settings().database_url(), poolclass=NullPool, hide_parameters=True
    )
