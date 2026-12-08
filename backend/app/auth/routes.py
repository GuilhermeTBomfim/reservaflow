from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response

from app.auth.dependencies import (
    AuthConfig,
    CurrentUser,
    Database,
    unauthorized,
    verify_origin,
)
from app.auth.limits import record_attempt
from app.auth.schemas import AccessResponse, LoginInput, RegistrationInput, UserResponse
from app.auth.sessions import (
    EmailAlreadyUsed,
    InvalidSession,
    SessionTokens,
    register_collaborator,
    revoke_session,
    rotate_session,
    start_session,
)
from app.auth.tokens import REFRESH_TTL, issue_access_token

AUTH_PATH = "/api/auth"
REFRESH_COOKIE = "reservaflow_refresh"
RefreshCookie = Annotated[str | None, Cookie(alias=REFRESH_COOKIE)]

router = APIRouter(prefix=AUTH_PATH, tags=["Autenticação"])


def session_response(
    response: Response, settings: AuthConfig, tokens: SessionTokens, now: datetime
) -> AccessResponse:
    response.headers["Cache-Control"] = "no-store"
    response.set_cookie(
        REFRESH_COOKIE,
        tokens.refresh_token,
        path=AUTH_PATH,
        max_age=int(REFRESH_TTL.total_seconds()),
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )
    return AccessResponse(
        access_token=issue_access_token(
            settings.jwt_secret.get_secret_value(),
            tokens.user_id,
            tokens.session_id,
            now,
        )
    )


@router.post("/register", status_code=201)
def register(payload: RegistrationInput, db: Database) -> UserResponse:
    try:
        user = register_collaborator(
            db,
            name=payload.name,
            last_name=payload.last_name,
            email=payload.email,
            password=payload.password.get_secret_value(),
        )
    except EmailAlreadyUsed:
        raise HTTPException(409, "E-mail já cadastrado.") from None
    return UserResponse.model_validate(user)


@router.post("/login", dependencies=[Depends(verify_origin)])
def login(
    request: Request,
    response: Response,
    payload: LoginInput,
    db: Database,
    settings: AuthConfig,
) -> AccessResponse:
    now = datetime.now(UTC)
    retry_after = record_attempt(
        db,
        action="login",
        email=payload.email,
        client_ip=request.client.host if request.client else "unknown",
        key=settings.jwt_secret.get_secret_value(),
        limit=settings.login_limit,
        window_seconds=settings.login_window_seconds,
        now=now,
    )
    if retry_after:
        raise HTTPException(
            429,
            "Limite de tentativas atingido.",
            headers={"Retry-After": str(retry_after)},
        )
    try:
        tokens = start_session(
            db, payload.email, payload.password.get_secret_value(), now
        )
    except InvalidSession:
        raise unauthorized() from None
    return session_response(response, settings, tokens, now)


@router.post("/refresh", dependencies=[Depends(verify_origin)])
def refresh(
    response: Response, db: Database, settings: AuthConfig, cookie: RefreshCookie = None
) -> AccessResponse:
    if not cookie:
        raise unauthorized()
    now = datetime.now(UTC)
    try:
        tokens = rotate_session(db, cookie, now)
    except InvalidSession:
        raise unauthorized() from None
    return session_response(response, settings, tokens, now)


@router.post("/logout", status_code=204, dependencies=[Depends(verify_origin)])
def logout(
    response: Response, db: Database, settings: AuthConfig, cookie: RefreshCookie = None
) -> None:
    if cookie:
        revoke_session(db, cookie, datetime.now(UTC))
    response.delete_cookie(
        REFRESH_COOKIE,
        path=AUTH_PATH,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


@router.get("/me")
def me(response: Response, user: CurrentUser) -> UserResponse:
    response.headers["Cache-Control"] = "no-store"
    return UserResponse.model_validate(user)
