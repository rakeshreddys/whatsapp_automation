"""Add follow_up_status and follow_up_time to customers

Revision ID: 002
Revises: 001
Create Date: 2026-05-24

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "customers",
        sa.Column("follow_up_status", sa.String(30), nullable=True),
    )
    op.add_column(
        "customers",
        sa.Column("follow_up_time", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index(
        "ix_customers_follow_up_status",
        "customers",
        ["follow_up_status"],
    )


def downgrade() -> None:
    op.drop_index("ix_customers_follow_up_status", table_name="customers")
    op.drop_column("customers", "follow_up_time")
    op.drop_column("customers", "follow_up_status")
