from datetime import date, datetime, timezone

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.logging import get_logger
from app.database import AsyncSessionLocal
from app.models.customer import Customer, CustomerStatus
from app.models.followup import FollowUpRecord, FollowUpStatus
from app.services.whatsapp_service import whatsapp_service

settings = get_settings()
logger = get_logger(__name__)
scheduler = AsyncIOScheduler()


async def process_pending_followups() -> None:
    if not settings.SCHEDULER_ENABLED:
        return

    logger.info("Running follow-up scheduler job")
    async with AsyncSessionLocal() as db:
        try:
            today = date.today()
            query = (
                select(Customer)
                .where(
                    and_(
                        Customer.is_deleted == False,  # noqa: E712
                        Customer.status == CustomerStatus.PENDING,
                        Customer.follow_up_date <= today,
                    )
                )
                .limit(settings.FOLLOWUP_BATCH_SIZE)
            )
            result = await db.execute(query)
            customers = result.scalars().all()

            for customer in customers:
                template = customer.template_name or "follow_up_reminder"
                params = None
                if customer.template_params:
                    params = list(customer.template_params.values()) if isinstance(customer.template_params, dict) else customer.template_params

                record = FollowUpRecord(
                    customer_id=customer.id,
                    status=FollowUpStatus.QUEUED,
                    scheduled_at=datetime.now(timezone.utc),
                )
                db.add(record)
                await db.flush()

                await whatsapp_service.send_template_message(
                    db=db,
                    customer=customer,
                    template_name=template,
                    template_params=params,
                    follow_up_record_id=record.id,
                )
                record.status = FollowUpStatus.SENT
                record.sent_at = datetime.now(timezone.utc)

            await db.commit()
            logger.info("Processed %d follow-ups", len(customers))
        except Exception:
            await db.rollback()
            logger.exception("Follow-up scheduler failed")


def start_scheduler() -> None:
    if settings.SCHEDULER_ENABLED:
        scheduler.add_job(
            process_pending_followups,
            "interval",
            minutes=settings.FOLLOWUP_INTERVAL_MINUTES,
            id="followup_job",
            replace_existing=True,
        )
        scheduler.start()
        logger.info("APScheduler started (interval=%dm)", settings.FOLLOWUP_INTERVAL_MINUTES)


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
