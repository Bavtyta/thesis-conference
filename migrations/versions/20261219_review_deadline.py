"""Store review assignment deadlines."""

from alembic import op
import sqlalchemy as sa

revision = "20261219_due"
down_revision = "20261219_events"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("reviews", sa.Column("due_at", sa.DateTime(timezone=True), nullable=True))


def downgrade():
    op.drop_column("reviews", "due_at")
