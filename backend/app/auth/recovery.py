import logging
from datetime import UTC, datetime, timedelta
from secrets import token_urlsafe

from sqlalchemy import Connection, Engine, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.auth.email import EmailSender, RecoverySettings, send_reset_email
from app.auth.models import PasswordResetToken, RefreshSession
from app.auth.passwords import password_hash
from app.auth.tokens import hash_token
from app.users.models import User

RESET_TTL = timedelta(hours=1)
logger = logging.getLogger(__name__)


class InvalidResetToken(Exception):
    pass


def issue_reset_token(db: Session, email: str, now: datetime) -> str | None:
    with db.begin():
        user_id = db.scalar(
            select(User.id)
            .where(User.email == email, User.is_active.is_(True))
            .with_for_update()
        )
        if user_id is None:
            return None
        token = token_urlsafe(32)
        db.add(
            PasswordResetToken(
                user_id=user_id,
                token_hash=hash_token(token),
                created_at=now,
                expires_at=now + RESET_TTL,
            )
        )
    return token


def process_recovery(
    bind: Engine | Connection,
    sender: EmailSender,
    config: RecoverySettings,
    email: str,
) -> None:
    try:
        with Session(bind) as db:
            token = issue_reset_token(db, email, datetime.now(UTC))
    except SQLAlchemyError:
        logger.warning(
            "Não foi possível registrar a solicitação de recuperação de senha."
        )
        return
    if token is not None:
        send_reset_email(sender, config, email, token)


def reset_password(db: Session, token: str, password: str, now: datetime) -> None:
    token_hash = hash_token(token)
    valid_token = (
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.used_at.is_(None),
        PasswordResetToken.expires_at > now,
    )
    with db.begin():
        user_id = db.scalar(select(PasswordResetToken.user_id).where(*valid_token))
    if user_id is None:
        raise InvalidResetToken

    new_hash = password_hash.hash(password)
    with db.begin():
        # Auth operations that create or rotate sessions also lock the user first.
        user = db.scalar(
            select(User)
            .where(User.id == user_id, User.is_active.is_(True))
            .with_for_update()
        )
        if user is None:
            raise InvalidResetToken
        consumed = db.scalar(
            update(PasswordResetToken)
            .where(PasswordResetToken.user_id == user_id, *valid_token)
            .values(used_at=now)
            .returning(PasswordResetToken.id)
        )
        if consumed is None:
            raise InvalidResetToken

        user.password_hash = new_hash
        invalidate_reset_tokens(db, user_id, now)
        db.execute(
            update(RefreshSession)
            .where(
                RefreshSession.user_id == user_id, RefreshSession.revoked_at.is_(None)
            )
            .values(revoked_at=now, updated_at=now)
        )


def invalidate_reset_tokens(db: Session, user_id: int, now: datetime) -> None:
    """Invalidate outstanding links while the caller holds the user row lock."""
    db.execute(
        update(PasswordResetToken)
        .where(
            PasswordResetToken.user_id == user_id,
            PasswordResetToken.used_at.is_(None),
        )
        .values(used_at=now)
    )
