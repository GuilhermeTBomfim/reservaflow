from datetime import datetime, timedelta
from hashlib import sha256
from secrets import token_urlsafe
from uuid import UUID

import jwt

ACCESS_TTL = timedelta(hours=2)
REFRESH_TTL = timedelta(days=7)
ISSUER = "reservaflow"
AUDIENCE = "reservaflow-api"


def hash_token(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def new_refresh_token() -> str:
    return token_urlsafe(32)


def issue_access_token(
    secret: str, user_id: int, session_id: UUID, now: datetime
) -> str:
    return jwt.encode(
        {
            "iss": ISSUER,
            "aud": AUDIENCE,
            "sub": str(user_id),
            "sid": str(session_id),
            "iat": now,
            "exp": now + ACCESS_TTL,
        },
        secret,
        algorithm="HS256",
    )


def read_access_token(token: str, secret: str) -> tuple[int, UUID]:
    claims = jwt.decode(
        token,
        secret,
        algorithms=["HS256"],
        audience=AUDIENCE,
        issuer=ISSUER,
        options={"require": ["iss", "aud", "sub", "sid", "iat", "exp"]},
    )
    return int(claims["sub"]), UUID(claims["sid"])
