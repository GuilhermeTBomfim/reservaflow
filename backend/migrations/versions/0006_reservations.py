"""Add reservations and enforce resource exclusivity in PostgreSQL."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0006_reservations"
down_revision = "0005_resource_image"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public")
    status = postgresql.ENUM(
        "reserved", "canceled", "finished", name="reservation_status", create_type=False
    )
    status.create(op.get_bind(), checkfirst=False)
    op.create_table(
        "reservations",
        sa.Column("id", sa.Integer(), sa.Identity(), primary_key=True),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "resource_id",
            sa.Integer(),
            sa.ForeignKey("resources.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "created_by",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("start_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("purpose", sa.Text(), nullable=False),
        sa.Column("status", status, server_default="reserved", nullable=False),
        sa.Column("canceled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "canceled_by",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint("start_at < end_at", name="ck_reservations_period"),
        sa.CheckConstraint(
            "char_length(purpose) <= 1000 AND purpose ~ '[^[:space:]]'",
            name="ck_reservations_purpose",
        ),
        sa.CheckConstraint(
            "(status = 'canceled' AND canceled_at IS NOT NULL AND canceled_by IS NOT NULL "
            "AND canceled_at < start_at) OR "
            "(status <> 'canceled' AND canceled_at IS NULL AND canceled_by IS NULL)",
            name="ck_reservations_cancellation",
        ),
    )
    op.execute("""
        DO $migration$
        DECLARE
            extension_schema text;
        BEGIN
            SELECT ns.nspname INTO STRICT extension_schema
            FROM pg_catalog.pg_extension ext
            JOIN pg_catalog.pg_namespace ns ON ns.oid = ext.extnamespace
            WHERE ext.extname = 'btree_gist';

            EXECUTE format($ddl$
                ALTER TABLE reservations ADD CONSTRAINT ex_reservations_resource_period
                EXCLUDE USING gist (
                    resource_id %I.gist_int4_ops WITH =,
                    tstzrange(start_at, end_at, '[)') WITH &&
                )
                WHERE (status IN ('reserved', 'finished'))
            $ddl$, extension_schema);
        END
        $migration$;
    """)
    op.create_index(
        "ix_reservations_user_period", "reservations", ["user_id", "start_at", "id"]
    )
    op.create_index(
        "ix_reservations_resource_start", "reservations", ["resource_id", "start_at"]
    )
    op.create_index(
        "ix_reservations_pending_finish",
        "reservations",
        ["end_at"],
        postgresql_where=sa.text("status = 'reserved'"),
    )


def downgrade() -> None:
    op.drop_table("reservations")
    postgresql.ENUM(name="reservation_status").drop(op.get_bind(), checkfirst=False)
    # btree_gist may already have existed or support other schemas in this database.
