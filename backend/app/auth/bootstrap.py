from typing import Annotated

from pydantic import (
    EmailStr,
    Field,
    SecretStr,
    StringConstraints,
    ValidationError,
    field_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import Connection, Engine, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError

from app.auth.passwords import password_hash
from app.database import make_engine
from app.users.identity import Role, normalize_email
from app.users.models import User

Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]


class MasterSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="RESERVAFLOW_MASTER_", hide_input_in_errors=True
    )

    name: Name
    last_name: Name
    email: Annotated[EmailStr, Field(max_length=254)]
    password: SecretStr

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value()) < 8:
            raise ValueError("A senha deve ter pelo menos 8 caracteres.")
        return value


class MasterConflictError(Exception):
    pass


def bootstrap_master(engine: Engine, config: MasterSettings) -> bool:
    with engine.begin() as connection:
        return ensure_master(connection, config)


def ensure_master(connection: Connection, config: MasterSettings) -> bool:
    email = normalize_email(config.email)
    statement = (
        insert(User)
        .values(
            name=config.name,
            last_name=config.last_name,
            email=email,
            password_hash=password_hash.hash(config.password.get_secret_value()),
            role=Role.MASTER,
        )
        .on_conflict_do_nothing()
        .returning(User.id)
    )
    # O índice parcial e a unicidade do e-mail arbitram provisionamentos concorrentes.
    if connection.scalar(statement) is not None:
        return True
    existing = connection.scalar(select(User.email).where(User.role == Role.MASTER))
    if existing == email:
        return False
    raise MasterConflictError(
        "O e-mail configurado conflita com uma conta existente ou com o master atual."
    )


def main() -> int:
    try:
        config = MasterSettings()
        engine = make_engine()
        try:
            created = bootstrap_master(engine, config)
        finally:
            engine.dispose()
    except ValidationError:
        print("Configuração do master ou do banco ausente ou inválida.")
        return 1
    except MasterConflictError as error:
        print(str(error))
        return 1
    except SQLAlchemyError:
        print(
            "Falha no banco durante o provisionamento. Confira a conexão e as migrations."
        )
        return 1

    print(
        "Conta master provisionada."
        if created
        else "Conta master existente preservada."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
