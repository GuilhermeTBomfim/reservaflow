"""Create shared counters for authentication attempt limits."""

import sqlalchemy as sa
from alembic import op

revision = "0002_auth_attempts"
down_revision = "0001_identity"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "auth_attempt_counters",
        sa.Column("bucket", sa.String(100), primary_key=True),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("attempts > 0", name="ck_auth_attempts_positive"),
    )
    op.create_index(
        "ix_auth_attempts_expires_at", "auth_attempt_counters", ["expires_at"]
    )


def downgrade() -> None:
    op.drop_table("auth_attempt_counters")
