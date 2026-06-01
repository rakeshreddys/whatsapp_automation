from typing import Annotated, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import AdminUser
from app.database import get_db
from app.models.audit import AuditLog
from app.schemas.common import ORMBase, PaginatedResponse

router = APIRouter(prefix="/audit", tags=["Audit"])


class AuditLogResponse(ORMBase):
    id: object
    user_id: Optional[object]
    action: str
    resource_type: str
    resource_id: Optional[str]
    details: Optional[dict]
    ip_address: Optional[str]
    created_at: object


@router.get("", response_model=PaginatedResponse[AuditLogResponse])
async def list_audit_logs(
    _: AdminUser,
    db: Annotated[AsyncSession, Depends(get_db)],
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    action: Optional[str] = None,
) -> PaginatedResponse[AuditLogResponse]:
    query = select(AuditLog)
    if action:
        query = query.where(AuditLog.action == action)
    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    result = await db.execute(query.order_by(AuditLog.created_at.desc()).offset((page - 1) * page_size).limit(page_size))
    items = list(result.scalars().all())
    pages = max(1, (total + page_size - 1) // page_size) if total else 1
    return PaginatedResponse(items=items, total=total or 0, page=page, page_size=page_size, pages=pages)
