from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from functools import lru_cache
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from pydantic import ValidationError
from sqlalchemy import Engine
from sqlalchemy.orm import Session

from app.auth.config import AuthSettings, auth_settings
from app.auth.sessions import InvalidSession, active_user
from app.auth.tokens import read_access_token
from app.database import make_engine
from app.users.identity import Role
from app.users.models import User


@lru_cache
def api_engine() -> Engine:
    return make_engine()


def get_db() -> Iterator[Session]:
    with Session(api_engine(), expire_on_commit=False) as db:
        yield db


def get_auth_settings() -> AuthSettings:
    try:
        return auth_settings()
    except ValidationError:
        raise HTTPException(503, "Autenticação indisponível.") from None


Database = Annotated[Session, Depends(get_db)]
AuthConfig = Annotated[AuthSettings, Depends(get_auth_settings)]
Bearer = Annotated[
    HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
]


def unauthorized() -> HTTPException:
    return HTTPException(
        401, "Credenciais ou sessão inválidas.", headers={"WWW-Authenticate": "Bearer"}
    )


def verify_origin(request: Request, settings: AuthConfig) -> None:
    origins = request.headers.getlist("origin")
    if len(origins) != 1 or origins[0] not in settings.allowed_origins:
        raise HTTPException(403, "Origem não autorizada.")


def get_current_user(db: Database, settings: AuthConfig, bearer: Bearer) -> User:
    if bearer is None:
        raise unauthorized()
    try:
        user_id, session_id = read_access_token(
            bearer.credentials, settings.jwt_secret.get_secret_value()
        )
        return active_user(db, user_id, session_id, datetime.now(UTC))
    except (InvalidTokenError, InvalidSession, ValueError, TypeError, AttributeError):
        raise unauthorized() from None


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_roles(*roles: Role) -> Callable[..., User]:
    def authorized_user(user: CurrentUser) -> User:
        if user.role not in roles:
            raise HTTPException(403, "Acesso não autorizado.")
        return user

    return authorized_user
