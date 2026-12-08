from dataclasses import dataclass
from datetime import datetime
from secrets import token_urlsafe
from uuid import UUID, uuid4

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth.models import RefreshSession
from app.auth.passwords import password_hash
from app.auth.tokens import REFRESH_TTL, hash_token, new_refresh_token
from app.users.identity import Role
from app.users.models import User

_DUMMY_HASH = password_hash.hash(token_urlsafe(32))


class InvalidSession(Exception):
    pass


class EmailAlreadyUsed(Exception):
    pass


@dataclass(frozen=True)
class SessionTokens:
    user_id: int
    session_id: UUID
    refresh_token: str


def register_collaborator(
    db: Session, *, name: str, last_name: str, email: str, password: str
) -> User:
    hashed = password_hash.hash(password)
    with db.begin():
        user = db.scalars(
            insert(User)
            .values(
                name=name,
                last_name=last_name,
                email=email,
                password_hash=hashed,
                role=Role.COLLABORATOR,
            )
            .on_conflict_do_nothing(index_elements=[User.email])
            .returning(User)
        ).one_or_none()
        if user is None:
            raise EmailAlreadyUsed
    return user


def start_session(
    db: Session, email: str, password: str, now: datetime
) -> SessionTokens:
    with db.begin():
        account = db.execute(
            select(User.id, User.password_hash).where(User.email == email)
        ).one_or_none()
    if (
        not password_hash.verify(
            password, account.password_hash if account else _DUMMY_HASH
        )
        or account is None
    ):
        raise InvalidSession

    tokens = SessionTokens(account.id, uuid4(), new_refresh_token())
    with db.begin():
        # Password reset and deactivation also lock the user before changing sessions.
        user = db.scalar(select(User).where(User.id == account.id).with_for_update())
        if (
            user is None
            or not user.is_active
            or user.password_hash != account.password_hash
        ):
            raise InvalidSession
        db.add(
            RefreshSession(
                user_id=tokens.user_id,
                session_id=tokens.session_id,
                token_hash=hash_token(tokens.refresh_token),
                expires_at=now + REFRESH_TTL,
            )
        )
    return tokens


def rotate_session(db: Session, token: str, now: datetime) -> SessionTokens:
    previous_hash = hash_token(token)
    replacement = new_refresh_token()
    with db.begin():
        user_id = db.scalar(
            select(RefreshSession.user_id).where(
                RefreshSession.token_hash == previous_hash
            )
        )
        if user_id is None:
            raise InvalidSession
        user = db.scalar(select(User).where(User.id == user_id).with_for_update())
        if user is None or not user.is_active:
            raise InvalidSession
        session_id = db.scalar(
            update(RefreshSession)
            .where(
                RefreshSession.user_id == user_id,
                RefreshSession.token_hash == previous_hash,
                RefreshSession.revoked_at.is_(None),
                RefreshSession.expires_at > now,
            )
            .values(
                token_hash=hash_token(replacement),
                expires_at=now + REFRESH_TTL,
                updated_at=now,
            )
            .returning(RefreshSession.session_id)
        )
        if session_id is None:
            raise InvalidSession
    return SessionTokens(user_id, session_id, replacement)


def revoke_session(db: Session, token: str, now: datetime) -> None:
    with db.begin():
        db.execute(
            update(RefreshSession)
            .where(
                RefreshSession.token_hash == hash_token(token),
                RefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=now, updated_at=now)
        )


def active_user(db: Session, user_id: int, session_id: UUID, now: datetime) -> User:
    with db.begin():
        user = db.scalar(
            select(User)
            .join(RefreshSession, RefreshSession.user_id == User.id)
            .where(
                User.id == user_id,
                User.is_active.is_(True),
                RefreshSession.session_id == session_id,
                RefreshSession.revoked_at.is_(None),
                RefreshSession.expires_at > now,
            )
        )
        if user is None:
            raise InvalidSession
    return user
