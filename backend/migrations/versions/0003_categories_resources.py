"""Create categories and the resource records referenced by category management."""

import sqlalchemy as sa
from alembic import op

revision = "0003_categories_resources"
down_revision = "0002_auth_attempts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "categories",
        sa.Column("id", sa.Integer(), sa.Identity(), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint(
            "name <> '' AND name = btrim(name)", name="ck_categories_name"
        ),
    )
    op.create_index(
        "uq_categories_normalized_name",
        "categories",
        [sa.text("lower(name)")],
        unique=True,
    )
    op.create_table(
        "resources",
        sa.Column("id", sa.Integer(), sa.Identity(), primary_key=True),
        sa.Column(
            "category_id",
            sa.Integer(),
            sa.ForeignKey("categories.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("location", sa.String(255), nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("image_url", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("min_booking_minutes", sa.Integer(), nullable=False),
        sa.Column("max_booking_minutes", sa.Integer(), nullable=False),
        sa.Column("slot_interval_minutes", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint("capacity > 0", name="ck_resources_capacity"),
        sa.CheckConstraint(
            "slot_interval_minutes IN (15, 30, 60, 90, 120)",
            name="ck_resources_slot_interval",
        ),
        sa.CheckConstraint(
            "min_booking_minutes > 0 AND max_booking_minutes >= min_booking_minutes"
            " AND min_booking_minutes % NULLIF(slot_interval_minutes, 0) = 0"
            " AND max_booking_minutes % NULLIF(slot_interval_minutes, 0) = 0",
            name="ck_resources_booking_duration",
        ),
    )
    op.create_index("ix_resources_category_id", "resources", ["category_id"])


def downgrade() -> None:
    op.drop_table("resources")
    op.drop_table("categories")
