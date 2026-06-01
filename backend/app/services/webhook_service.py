from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import get_logger
from app.models.conversation import ConversationMessage
from app.models.customer import Customer, CustomerStatus, FollowUpDisposition
from app.models.followup import FollowUpRecord, FollowUpStatus
from app.models.whatsapp import MessageDirection, WebhookEvent
from app.services.ai_agent_service import analyze_customer_reply
from app.services.whatsapp_service import whatsapp_service

logger = get_logger(__name__)


async def store_webhook_event(db: AsyncSession, payload: dict[str, Any]) -> WebhookEvent:
    event = WebhookEvent(
        event_type="whatsapp",
        payload=payload,
        processed=False,
    )
    db.add(event)
    await db.flush()
    return event


async def process_webhook_payload(db: AsyncSession, payload: dict[str, Any]) -> WebhookEvent:
    event = await store_webhook_event(db, payload)

    try:
        entries = payload.get("entry", [])
        for entry in entries:
            changes = entry.get("changes", [])
            for change in changes:
                value = change.get("value", {})
                statuses = value.get("statuses", [])
                for status_item in statuses:
                    wamid = status_item.get("id")
                    status = status_item.get("status")
                    if wamid and status:
                        event.wamid = wamid
                        await whatsapp_service.process_status_update(db, wamid, status)

                messages = value.get("messages", [])
                for msg in messages:
                    phone = msg.get("from")
                    wamid = msg.get("id")
                    text_body = ""
                    if msg.get("type") == "text":
                        text_body = msg.get("text", {}).get("body", "")
                    elif msg.get("type") == "button":
                        text_body = msg.get("button", {}).get("text", "")

                    if phone and text_body:
                        event.phone = phone
                        result = await db.execute(
                            select(Customer)
                            .where(
                                Customer.phone.contains(phone[-10:]),
                                Customer.is_deleted == False,  # noqa: E712
                            )
                            .order_by(Customer.created_at.desc())  # newest wins when duplicates exist
                            .limit(1)
                        )
                        customer = result.scalar_one_or_none()
                        if customer:
                            # Store inbound message in conversation
                            conv = ConversationMessage(
                                customer_id=customer.id,
                                wamid=wamid,
                                direction=MessageDirection.INBOUND,
                                content=text_body,
                                message_type=msg.get("type", "text"),
                            )
                            db.add(conv)
                            customer.status = CustomerStatus.REPLIED
                            records = await db.execute(
                                select(FollowUpRecord).where(
                                    FollowUpRecord.customer_id == customer.id,
                                    FollowUpRecord.status != FollowUpStatus.REPLIED,
                                )
                            )
                            for record in records.scalars().all():
                                record.status = FollowUpStatus.REPLIED

                            # Fetch recent conversation history for context
                            history_result = await db.execute(
                                select(ConversationMessage)
                                .where(ConversationMessage.customer_id == customer.id)
                                .order_by(ConversationMessage.created_at.desc())
                                .limit(5)
                            )
                            history = [
                                {"direction": m.direction.value, "content": m.content}
                                for m in reversed(history_result.scalars().all())
                            ]

                            # Call AI agent to analyse the reply
                            try:
                                agent_result = await analyze_customer_reply(
                                    customer_name=customer.name,
                                    message_text=text_body,
                                    conversation_history=history,
                                )
                                disposition = agent_result.get("disposition", "off_topic")
                                reply_text = agent_result.get("reply")

                                # Update follow_up_status on customer
                                if disposition == "follow_up_required":
                                    customer.follow_up_status = FollowUpDisposition.FOLLOW_UP_REQUIRED
                                elif disposition == "not_required":
                                    customer.follow_up_status = FollowUpDisposition.NOT_REQUIRED
                                elif disposition == "agent_intervention_required":
                                    customer.follow_up_status = FollowUpDisposition.AGENT_INTERVENTION_REQUIRED
                                # "off_topic" → do NOT update status

                                # Send auto-reply if applicable
                                if reply_text and disposition != "off_topic":
                                    auto_reply_msg = await whatsapp_service.send_text_message(
                                        db=db,
                                        customer=customer,
                                        text_body=reply_text,
                                    )
                                    # Also log the auto-reply in conversation history
                                    auto_conv = ConversationMessage(
                                        customer_id=customer.id,
                                        wamid=auto_reply_msg.wamid,
                                        direction=MessageDirection.OUTBOUND,
                                        content=reply_text,
                                        message_type="text",
                                    )
                                    db.add(auto_conv)
                            except Exception as agent_err:
                                logger.error("AI agent call failed: %s", agent_err)

        event.processed = True
        event.processed_at = datetime.now(timezone.utc)
    except Exception as e:
        event.error_message = str(e)
        logger.exception("Webhook processing error")

    await db.flush()
    return event
