"""Index the start date for dashboard ranges and upcoming reservations."""

from alembic import op

revision = "0007_dashboard_period_index"
down_revision = "0006_reservations"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("ix_reservations_start_at", "reservations", ["start_at", "id"])


def downgrade() -> None:
    op.drop_index("ix_reservations_start_at", table_name="reservations")
