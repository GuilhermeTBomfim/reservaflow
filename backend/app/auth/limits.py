from datetime import datetime, timedelta
from hmac import digest
from math import ceil
from typing import Literal

from sqlalchemy import case, delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth.models import AttemptCounter


def record_attempt(
    db: Session,
    *,
    action: Literal["login", "recovery"],
    email: str,
    client_ip: str,
    key: str,
    limit: int,
    window_seconds: int,
    now: datetime,
) -> int:
    expires_at = now + timedelta(seconds=window_seconds)
    retry_after = 0
    with db.begin():
        for kind, value in (("ip", client_ip), ("email", email)):
            fingerprint = digest(key.encode(), value.encode(), "sha256").hex()
            bucket = f"{action}:{kind}:{fingerprint}"
            reset = AttemptCounter.expires_at <= now
            result = db.execute(
                insert(AttemptCounter)
                .values(bucket=bucket, attempts=1, expires_at=expires_at)
                .on_conflict_do_update(
                    index_elements=[AttemptCounter.bucket],
                    set_={
                        "attempts": case((reset, 1), else_=AttemptCounter.attempts + 1),
                        "expires_at": case(
                            (reset, expires_at), else_=AttemptCounter.expires_at
                        ),
                    },
                    where=reset | (AttemptCounter.attempts < limit),
                )
                .returning(AttemptCounter.bucket)
            ).scalar_one_or_none()
            if result is None:
                stored_expiration = db.execute(
                    select(AttemptCounter.expires_at).where(
                        AttemptCounter.bucket == bucket
                    )
                ).scalar_one()
                retry_after = max(
                    retry_after, ceil((stored_expiration - now).total_seconds())
                )
                break
    # Cleanup follows the counter transaction separately to keep lock ordering stable.
    expired = (
        select(AttemptCounter.bucket)
        .where(AttemptCounter.expires_at <= now)
        .order_by(AttemptCounter.expires_at)
        .limit(100)
        .with_for_update(skip_locked=True)
    )
    with db.begin():
        db.execute(delete(AttemptCounter).where(AttemptCounter.bucket.in_(expired)))
    return retry_after
