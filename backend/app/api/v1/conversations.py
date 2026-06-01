from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser
from app.database import get_db
from app.models.conversation import ConversationMessage
from app.schemas.common import ORMBase

router = APIRouter(prefix="/conversations", tags=["Conversations"])


class ConversationResponse(ORMBase):
    id: UUID
    customer_id: UUID
    wamid: str | None
    direction: str
    content: str
    message_type: str
    created_at: object


@router.get("/customer/{customer_id}", response_model=list[ConversationResponse])
async def get_customer_conversations(
    customer_id: UUID,
    _: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[ConversationMessage]:
    result = await db.execute(
        select(ConversationMessage)
        .where(ConversationMessage.customer_id == customer_id)
        .order_by(ConversationMessage.created_at.asc())
    )
    return list(result.scalars().all())
