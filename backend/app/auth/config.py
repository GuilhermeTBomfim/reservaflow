from functools import lru_cache

from pydantic import PositiveInt, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class AuthSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="RESERVAFLOW_AUTH_", hide_input_in_errors=True
    )

    jwt_secret: SecretStr
    allowed_origins: frozenset[str] = frozenset(
        {"http://127.0.0.1:5173", "http://localhost:5173"}
    )
    cookie_secure: bool = True
    login_limit: PositiveInt = 10
    login_window_seconds: PositiveInt = 900
    recovery_limit: PositiveInt = 5
    recovery_window_seconds: PositiveInt = 3600

    @field_validator("jwt_secret")
    @classmethod
    def validate_signing_key(cls, value: SecretStr) -> SecretStr:
        if len(value.get_secret_value().encode()) < 32:
            raise ValueError("A chave JWT deve ter pelo menos 32 bytes.")
        return value


@lru_cache
def auth_settings() -> AuthSettings:
    return AuthSettings()
