"""Delete todos owned by the former fixed development user.

Revision ID: 20261219_0002
Revises: 20261213_0001
Create Date: 2026-12-19
"""

import uuid

import sqlalchemy as sa
from alembic import op

revision = "20261219_0002"
down_revision = "20261213_0001"
branch_labels = None
depends_on = None

FORMER_DEVELOPMENT_OWNER_ID = uuid.UUID("00000000-0000-0000-0000-000000000001")


def upgrade() -> None:
    todos = sa.table("todos", sa.column("owner_id", sa.Uuid()))
    op.execute(sa.delete(todos).where(todos.c.owner_id == FORMER_DEVELOPMENT_OWNER_ID))


def downgrade() -> None:
    pass
