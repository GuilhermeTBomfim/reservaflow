"""Store the weekly availability of resources."""

import sqlalchemy as sa
from alembic import op

revision = "0004_resource_availability"
down_revision = "0003_categories_resources"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "resource_availability",
        sa.Column("id", sa.Integer(), sa.Identity(), primary_key=True),
        sa.Column(
            "resource_id",
            sa.Integer(),
            sa.ForeignKey("resources.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("day_of_week", sa.SmallInteger(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=False),
        sa.Column("end_time", sa.Time(), nullable=False),
        sa.UniqueConstraint("resource_id", "day_of_week", name="uq_availability_day"),
        sa.CheckConstraint("day_of_week BETWEEN 0 AND 6", name="ck_availability_day"),
        sa.CheckConstraint(
            "start_time < end_time AND end_time < TIME '24:00'",
            name="ck_availability_window",
        ),
    )


def downgrade() -> None:
    op.drop_table("resource_availability")
