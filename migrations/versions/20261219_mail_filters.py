"""Allow multiple statuses in a mailing filter."""

from alembic import op
import sqlalchemy as sa

revision = "20261219_filters"
down_revision = "20261219_drafts"
branch_labels = None
depends_on = None


def upgrade():
    op.alter_column("notifications", "status_filter", type_=sa.String(200))


def downgrade():
    op.alter_column("notifications", "status_filter", type_=sa.String(20))
