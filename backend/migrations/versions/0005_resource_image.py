"""Persist uploaded resource images alongside their resources."""

import sqlalchemy as sa
from alembic import op

revision = "0005_resource_image"
down_revision = "0004_resource_availability"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "resources", sa.Column("image_content", sa.LargeBinary(), nullable=True)
    )
    op.add_column(
        "resources", sa.Column("image_media_type", sa.String(16), nullable=True)
    )
    op.create_check_constraint(
        "ck_resource_image_upload",
        "resources",
        "(image_content IS NULL AND image_media_type IS NULL) OR ("
        "image_content IS NOT NULL AND image_media_type IS NOT NULL "
        "AND image_media_type IN ('image/jpeg', 'image/png', 'image/webp') "
        "AND octet_length(image_content) BETWEEN 1 AND 4194304)",
    )


def downgrade() -> None:
    op.drop_constraint("ck_resource_image_upload", "resources", type_="check")
    # Legacy URLs stay valid. The uploaded URL cannot serve an image after downgrade.
    op.drop_column("resources", "image_media_type")
    op.drop_column("resources", "image_content")
