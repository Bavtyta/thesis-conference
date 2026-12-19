"""Store structured authors and the submission contact."""

from alembic import op
import sqlalchemy as sa

revision = "20261219_contacts"
down_revision = "20261219_filters"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("abstracts", sa.Column("authors_data", sa.JSON()))
    op.add_column("abstracts", sa.Column("contact_email", sa.String(255)))


def downgrade():
    op.drop_column("abstracts", "contact_email")
    op.drop_column("abstracts", "authors_data")
