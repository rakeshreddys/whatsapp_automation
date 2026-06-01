from datetime import datetime, timezone
from typing import Any, Optional
from uuid import UUID

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.logging import get_logger
from app.models.customer import Customer, CustomerStatus, FollowUpDisposition
from app.models.followup import FollowUpRecord, FollowUpStatus
from app.models.whatsapp import MessageDirection, MessageStatus, WhatsAppMessage

settings = get_settings()
logger = get_logger(__name__)


class WhatsAppService:
    def __init__(self) -> None:
        self.api_url = settings.WHATSAPP_API_URL
        self.phone_number_id = settings.WHATSAPP_PHONE_NUMBER_ID
        self.access_token = settings.WHATSAPP_ACCESS_TOKEN

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.access_token}",
            "Content-Type": "application/json",
        }

    async def send_template_message(
        self,
        db: AsyncSession,
        customer: Customer,
        template_name: str,
        template_params: Optional[list[str]] = None,
        header_params: Optional[list[str]] = None,
        named_params: Optional[dict[str, str]] = None,
        language_code: str = "en",
        follow_up_record_id: Optional[UUID] = None,
    ) -> WhatsAppMessage:
        """Send a WhatsApp template message.

        Supports two parameter styles:
        - ``template_params`` (list): positional {{1}}, {{2}} … body params
        - ``named_params`` (dict): named {{param_name}} body params, e.g. {"date": "28/05/2026"}
        """
        phone = customer.phone
        if not phone.startswith("+"):
            phone = f"+{phone}" if len(phone) > 10 else f"+91{phone}"

        components = []
        if header_params:
            components.append(
                {
                    "type": "header",
                    "parameters": [{"type": "text", "text": p} for p in header_params],
                }
            )
        if named_params:
            # Named-variable format: {"parameter_name": "date", "type": "text", "text": "value"}
            components.append(
                {
                    "type": "body",
                    "parameters": [
                        {"type": "text", "parameter_name": k, "text": v}
                        for k, v in named_params.items()
                    ],
                }
            )
        elif template_params:
            # Positional format: {{1}}, {{2}} …
            components.append(
                {
                    "type": "body",
                    "parameters": [{"type": "text", "text": p} for p in template_params],
                }
            )

        payload = {
            "messaging_product": "whatsapp",
            "to": phone.lstrip("+"),
            "type": "template",
            "template": {
                "name": template_name,
                "language": {"code": language_code},
                "components": components,
            },
        }

        message = WhatsAppMessage(
            customer_id=customer.id,
            follow_up_record_id=follow_up_record_id,
            template_name=template_name,
            direction=MessageDirection.OUTBOUND,
            status=MessageStatus.PENDING,
            payload=payload,
        )
        db.add(message)
        await db.flush()

        if not self.access_token or not self.phone_number_id:
            message.status = MessageStatus.FAILED
            message.error_message = "WhatsApp API not configured"
            logger.warning("WhatsApp API credentials missing; message marked failed")
            return message

        url = f"{self.api_url}/{self.phone_number_id}/messages"
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(url, json=payload, headers=self._headers())
                data = response.json()
                message.payload = {**payload, "response": data}

                if response.status_code == 200 and "messages" in data:
                    message.wamid = data["messages"][0].get("id")
                    message.status = MessageStatus.SENT
                    message.sent_at = datetime.now(timezone.utc)
                    customer.status = CustomerStatus.SENT
                else:
                    message.status = MessageStatus.FAILED
                    message.error_message = str(data.get("error", data))
                    customer.status = CustomerStatus.FAILED
                    logger.error("WhatsApp send failed: %s", data)
        except Exception as e:
            message.status = MessageStatus.FAILED
            message.error_message = str(e)
            customer.status = CustomerStatus.FAILED
            logger.exception("WhatsApp API error")

        await db.flush()
        return message

    async def send_text_message(
        self,
        db: AsyncSession,
        customer: Customer,
        text_body: str,
        follow_up_record_id: Optional[UUID] = None,
    ) -> WhatsAppMessage:
        """Send a free-form text message (only works within 24h customer service window)."""
        phone = customer.phone
        if not phone.startswith("+"):
            phone = f"+{phone}" if len(phone) > 10 else f"+91{phone}"

        payload = {
            "messaging_product": "whatsapp",
            "to": phone.lstrip("+"),
            "type": "text",
            "text": {"body": text_body, "preview_url": False},
        }

        message = WhatsAppMessage(
            customer_id=customer.id,
            follow_up_record_id=follow_up_record_id,
            direction=MessageDirection.OUTBOUND,
            status=MessageStatus.PENDING,
            body=text_body,
            payload=payload,
        )
        db.add(message)
        await db.flush()

        if not self.access_token or not self.phone_number_id:
            message.status = MessageStatus.FAILED
            message.error_message = "WhatsApp API not configured"
            logger.warning("WhatsApp API credentials missing; message marked failed")
            return message

        url = f"{self.api_url}/{self.phone_number_id}/messages"
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(url, json=payload, headers=self._headers())
                data = response.json()
                message.payload = {**payload, "response": data}

                if response.status_code == 200 and "messages" in data:
                    message.wamid = data["messages"][0].get("id")
                    message.status = MessageStatus.SENT
                    message.sent_at = datetime.now(timezone.utc)
                    customer.status = CustomerStatus.SENT
                else:
                    message.status = MessageStatus.FAILED
                    message.error_message = str(data.get("error", data))
                    customer.status = CustomerStatus.FAILED
                    logger.error("WhatsApp text send failed: %s", data)
        except Exception as e:
            message.status = MessageStatus.FAILED
            message.error_message = str(e)
            customer.status = CustomerStatus.FAILED
            logger.exception("WhatsApp API error (text message)")

        await db.flush()
        return message

    async def process_status_update(
        self,
        db: AsyncSession,
        wamid: str,
        status: str,
        timestamp: Optional[str] = None,
    ) -> None:
        result = await db.execute(select(WhatsAppMessage).where(WhatsAppMessage.wamid == wamid))
        message = result.scalar_one_or_none()
        if not message:
            return

        ts = datetime.now(timezone.utc)
        status_map = {
            "sent": (MessageStatus.SENT, "sent_at"),
            "delivered": (MessageStatus.DELIVERED, "delivered_at"),
            "read": (MessageStatus.READ, "read_at"),
            "failed": (MessageStatus.FAILED, None),
        }
        if status in status_map:
            new_status, attr = status_map[status]
            message.status = new_status
            if attr:
                setattr(message, attr, ts)

        customer_result = await db.execute(select(Customer).where(Customer.id == message.customer_id))
        customer = customer_result.scalar_one_or_none()
        if customer:
            customer_status_map = {
                "sent": CustomerStatus.SENT,
                "delivered": CustomerStatus.DELIVERED,
                "read": CustomerStatus.READ,
                "failed": CustomerStatus.FAILED,
            }
            if status in customer_status_map:
                customer.status = customer_status_map[status]
            # Auto-set "No Reply" when message delivered/read and customer hasn't replied yet
            if status in ("delivered", "read") and customer.follow_up_status is None:
                customer.follow_up_status = FollowUpDisposition.NO_REPLY

        if message.follow_up_record_id:
            record_result = await db.execute(
                select(FollowUpRecord).where(FollowUpRecord.id == message.follow_up_record_id)
            )
            record = record_result.scalar_one_or_none()
            if record:
                followup_map = {
                    "sent": FollowUpStatus.SENT,
                    "delivered": FollowUpStatus.DELIVERED,
                    "read": FollowUpStatus.READ,
                    "failed": FollowUpStatus.FAILED,
                }
                if status in followup_map:
                    record.status = followup_map[status]

        await db.flush()


whatsapp_service = WhatsAppService()
