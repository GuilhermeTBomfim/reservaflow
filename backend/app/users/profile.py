from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import PasswordResetToken
from app.auth.passwords import password_hash
from app.auth.sessions import EmailAlreadyUsed, InvalidSession
from app.users.administration import is_duplicate_email
from app.users.models import User


class CurrentPasswordRequired(Exception):
    pass


def update_profile(
    db: Session,
    user_id: int,
    *,
    name: str,
    last_name: str,
    email: str,
    current_password: str | None,
    new_password: str | None,
    now: datetime,
) -> User:
    try:
        with db.begin():
            user = db.scalar(
                select(User)
                .where(User.id == user_id, User.is_active.is_(True))
                .with_for_update()
                .execution_options(populate_existing=True)
            )
            if user is None:
                raise InvalidSession

            if email != user.email or new_password is not None:
                if not current_password or not password_hash.verify(
                    current_password, user.password_hash
                ):
                    raise CurrentPasswordRequired
                if new_password is not None:
                    user.password_hash = password_hash.hash(new_password)
                # Links issued for prior credentials must no longer reset this account.
                db.execute(
                    update(PasswordResetToken)
                    .where(
                        PasswordResetToken.user_id == user.id,
                        PasswordResetToken.used_at.is_(None),
                    )
                    .values(used_at=now)
                )
            user.name = name
            user.last_name = last_name
            user.email = email
    except IntegrityError as error:
        if is_duplicate_email(error):
            raise EmailAlreadyUsed from None
        raise
    return user
