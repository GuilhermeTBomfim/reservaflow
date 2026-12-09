from datetime import UTC, datetime

from sqlalchemy import func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import RefreshSession
from app.auth.passwords import password_hash
from app.auth.recovery import invalidate_reset_tokens
from app.auth.sessions import EmailAlreadyUsed
from app.users.identity import Role
from app.users.models import User


class AccountNotFound(Exception):
    pass


def list_managed_users(
    db: Session,
    *,
    role: Role,
    search: str,
    active: bool | None,
    page: int,
    page_size: int,
) -> tuple[list[User], int]:
    filters = [User.role == role]
    if search:
        filters.append(
            or_(
                func.concat(User.name, " ", User.last_name).icontains(
                    search, autoescape=True
                ),
                User.email.icontains(search, autoescape=True),
            )
        )
    if active is not None:
        filters.append(User.is_active.is_(active))
    with db.begin():
        total = db.scalar(select(func.count()).select_from(User).where(*filters))
        users = db.scalars(
            select(User)
            .where(*filters)
            .order_by(func.lower(User.name), func.lower(User.last_name), User.id)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return list(users), total or 0


def create_managed_user(
    db: Session, *, role: Role, name: str, last_name: str, email: str, password: str
) -> User:
    hashed = password_hash.hash(password)
    with db.begin():
        user = db.scalar(
            insert(User)
            .values(
                name=name,
                last_name=last_name,
                email=email,
                password_hash=hashed,
                role=role,
            )
            .on_conflict_do_nothing(index_elements=[User.email])
            .returning(User)
        )
        if user is None:
            raise EmailAlreadyUsed
    return user


def is_duplicate_email(error: IntegrityError) -> bool:
    diagnostic = getattr(error.orig, "diag", None)
    return getattr(diagnostic, "constraint_name", None) == "uq_users_email"


def edit_managed_user(
    db: Session, user_id: int, *, role: Role, name: str, last_name: str, email: str
) -> User:
    try:
        with db.begin():
            user = db.scalar(
                select(User)
                .where(User.id == user_id, User.role == role)
                .with_for_update()
            )
            if user is None:
                raise AccountNotFound
            if user.email != email:
                invalidate_reset_tokens(db, user.id, datetime.now(UTC))
            user.name = name
            user.last_name = last_name
            user.email = email
    except IntegrityError as error:
        if is_duplicate_email(error):
            raise EmailAlreadyUsed from None
        raise
    return user


def deactivate_managed_user(
    db: Session, user_id: int, now: datetime, *, role: Role
) -> User:
    with db.begin():
        user = db.scalar(
            select(User).where(User.id == user_id, User.role == role).with_for_update()
        )
        if user is None:
            raise AccountNotFound
        if user.is_active:
            user.is_active = False
            db.execute(
                update(RefreshSession)
                .where(
                    RefreshSession.user_id == user.id,
                    RefreshSession.revoked_at.is_(None),
                )
                .values(revoked_at=now, updated_at=now)
            )
    return user
