"""rename service_mode enum values to spec names

Revision ID: a1b2c3d4e5f6
Revises: 77096a5792a8
Create Date: 2027-01-01

Aligns service_mode values with the Phase 3B API contract:
  visit -> visits_customer, shop -> customers_visit_shop, both unchanged.
Table is empty so this is a safe metadata-only rename.
"""
from alembic import op

revision = "a1b2c3d4e5f6"
down_revision = "77096a5792a8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE service_mode RENAME VALUE 'visit' TO 'visits_customer'")
    op.execute("ALTER TYPE service_mode RENAME VALUE 'shop' TO 'customers_visit_shop'")


def downgrade() -> None:
    op.execute("ALTER TYPE service_mode RENAME VALUE 'visits_customer' TO 'visit'")
    op.execute("ALTER TYPE service_mode RENAME VALUE 'customers_visit_shop' TO 'shop'")
