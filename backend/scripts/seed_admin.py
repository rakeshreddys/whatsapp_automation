"""Seed default admin user. Run: python -m scripts.seed_admin"""
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select

from app.core.security import get_password_hash
from app.database import AsyncSessionLocal
from app.models.user import User, UserRole


async def seed() -> None:
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.email == "admin@healthaxis.com"))
        if result.scalar_one_or_none():
            print("Admin user already exists")
            return
        admin = User(
            email="admin@healthaxis.com",
            full_name="System Admin",
            hashed_password=get_password_hash("Admin@123456"),
            role=UserRole.ADMIN,
            is_active=True,
        )
        db.add(admin)
        await db.commit()
        print("Created admin: admin@healthaxis.com / Admin@123456")


if __name__ == "__main__":
    asyncio.run(seed())
