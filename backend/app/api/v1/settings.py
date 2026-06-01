from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import AdminUser
from app.database import get_db
from app.models.setting import AppSetting
from app.schemas.common import MessageResponse, ORMBase

router = APIRouter(prefix="/settings", tags=["Settings"])


class SettingResponse(ORMBase):
    key: str
    value: str
    description: str | None


class SettingUpdate(BaseModel):
    value: str
    description: str | None = None


@router.get("", response_model=list[SettingResponse])
async def list_settings(_: AdminUser, db: Annotated[AsyncSession, Depends(get_db)]) -> list[AppSetting]:
    result = await db.execute(select(AppSetting).order_by(AppSetting.key))
    return list(result.scalars().all())


@router.put("/{key}", response_model=SettingResponse)
async def upsert_setting(
    key: str,
    data: SettingUpdate,
    _: AdminUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> AppSetting:
    result = await db.execute(select(AppSetting).where(AppSetting.key == key))
    setting = result.scalar_one_or_none()
    if setting:
        setting.value = data.value
        if data.description is not None:
            setting.description = data.description
    else:
        setting = AppSetting(key=key, value=data.value, description=data.description)
        db.add(setting)
    await db.flush()
    return setting
