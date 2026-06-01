from __future__ import annotations

import uuid
from typing import Any, Optional

from sqlalchemy import JSON, String, TypeDecorator
from sqlalchemy.dialects import postgresql


class SqliteUUID(TypeDecorator):
    """Store UUID as string; required for reliable SQLite WHERE clauses."""

    impl = String(36)
    cache_ok = True

    def process_bind_param(self, value: Optional[Any], dialect: Any) -> Optional[str]:
        if value is not None:
            return str(value)
        return value

    def process_result_value(self, value: Optional[str], dialect: Any) -> Optional[uuid.UUID]:
        if value is not None:
            return uuid.UUID(value)
        return value


def configure_sqlite_metadata(metadata: Any) -> None:
    from sqlalchemy import Uuid as SAUuid

    for table in metadata.tables.values():
        for column in table.columns:
            if isinstance(column.type, postgresql.JSONB):
                column.type = JSON()
            elif isinstance(column.type, (postgresql.UUID, SAUuid)):
                column.type = SqliteUUID()
