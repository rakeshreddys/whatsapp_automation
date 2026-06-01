"""Initialize local SQLite DB and seed admin. Run: python -m scripts.init_local_db"""
import asyncio
import sys
import uuid
from pathlib import Path
from typing import Any, Optional

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import JSON, String, TypeDecorator, select
from sqlalchemy.dialects import postgresql
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.security import get_password_hash
from app.database import Base
from app.models.user import User, UserRole

DB_PATH = Path(__file__).resolve().parents[1] / "whatsapp_followup.db"
DATABASE_URL = f"sqlite+aiosqlite:///{DB_PATH}"


class SqliteUUID(TypeDecorator):
    impl = String(36)
    cache_ok = True

    def process_bind_param(self, value: Optional[Any], dialect: Any) -> Optional[str]:
        return str(value) if value is not None else value

    def process_result_value(self, value: Optional[str], dialect: Any) -> Optional[uuid.UUID]:
        return uuid.UUID(value) if value is not None else value


def adapt_metadata_for_sqlite() -> None:
    from sqlalchemy import Uuid as SAUuid

    for table in Base.metadata.tables.values():
        for column in table.columns:
            if isinstance(column.type, postgresql.JSONB):
                column.type = JSON()
            elif isinstance(column.type, (postgresql.UUID, SAUuid)):
                column.type = SqliteUUID()


async def main() -> None:
    adapt_metadata_for_sqlite()
    engine = create_async_engine(DATABASE_URL, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    Session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with Session() as db:
        result = await db.execute(select(User).where(User.email == "admin@healthaxis.com"))
        if not result.scalar_one_or_none():
            db.add(
                User(
                    email="admin@healthaxis.com",
                    full_name="System Admin",
                    hashed_password=get_password_hash("Admin@123456"),
                    role=UserRole.ADMIN,
                    is_active=True,
                )
            )
            await db.commit()
            print("Created admin: admin@healthaxis.com / Admin@123456")
        else:
            print("Admin user already exists")

    await engine.dispose()
    print(f"Database ready: {DB_PATH}")


if __name__ == "__main__":
    asyncio.run(main())
