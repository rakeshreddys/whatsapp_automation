from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.customer import Customer, CustomerStatus, FollowUpDisposition
from app.models.whatsapp import MessageStatus, WhatsAppMessage
from app.schemas.dashboard import (
    AgeBracketStat,
    DashboardStats,
    GenderFollowUpStat,
    SpecialtyFollowUpStat,
    StatusCount,
    WeekdayCount,
)

WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
AGE_BRACKETS = [
    ("0-17", 0, 17),
    ("18-30", 18, 30),
    ("31-45", 31, 45),
    ("46-60", 46, 60),
    ("61+", 61, 999),
]


async def get_dashboard_stats(db: AsyncSession) -> DashboardStats:
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today = date.today()

    total = await db.scalar(
        select(func.count(Customer.id)).where(Customer.is_deleted == False)  # noqa: E712
    )
    pending = await db.scalar(
        select(func.count(Customer.id)).where(
            Customer.is_deleted == False,  # noqa: E712
            Customer.status == CustomerStatus.PENDING,
        )
    )

    status_counts_result = await db.execute(
        select(Customer.status, func.count(Customer.id))
        .where(Customer.is_deleted == False)  # noqa: E712
        .group_by(Customer.status)
    )
    status_breakdown = [
        StatusCount(status=row[0].value, count=row[1]) for row in status_counts_result.all()
    ]

    async def count_messages_today(status: MessageStatus) -> int:
        return (
            await db.scalar(
                select(func.count(WhatsAppMessage.id)).where(
                    WhatsAppMessage.status == status,
                    WhatsAppMessage.created_at >= today_start,
                )
            )
            or 0
        )

    sent_today = await count_messages_today(MessageStatus.SENT)
    delivered_today = await count_messages_today(MessageStatus.DELIVERED)
    read_today = await count_messages_today(MessageStatus.READ)
    failed_today = await count_messages_today(MessageStatus.FAILED)

    replied_today = await db.scalar(
        select(func.count(Customer.id)).where(
            Customer.status == CustomerStatus.REPLIED,
            Customer.updated_at >= today_start,
            Customer.is_deleted == False,  # noqa: E712
        )
    )

    messages_last_7_days = []
    for i in range(6, -1, -1):
        day = date.today() - timedelta(days=i)
        day_start = datetime.combine(day, datetime.min.time()).replace(tzinfo=timezone.utc)
        day_end = day_start + timedelta(days=1)
        count = (
            await db.scalar(
                select(func.count(WhatsAppMessage.id)).where(
                    WhatsAppMessage.created_at >= day_start,
                    WhatsAppMessage.created_at < day_end,
                )
            )
            or 0
        )
        messages_last_7_days.append({"date": day.isoformat(), "count": count})

    # ── Follow-up disposition counts ─────────────────────────────────────────
    follow_up_required_count = await db.scalar(
        select(func.count(Customer.id)).where(
            Customer.is_deleted == False,  # noqa: E712
            Customer.follow_up_status == FollowUpDisposition.FOLLOW_UP_REQUIRED,
        )
    ) or 0

    no_reply_count = await db.scalar(
        select(func.count(Customer.id)).where(
            Customer.is_deleted == False,  # noqa: E712
            Customer.follow_up_status == FollowUpDisposition.NO_REPLY,
        )
    ) or 0

    not_required_count = await db.scalar(
        select(func.count(Customer.id)).where(
            Customer.is_deleted == False,  # noqa: E712
            Customer.follow_up_status == FollowUpDisposition.NOT_REQUIRED,
        )
    ) or 0

    agent_intervention_count = await db.scalar(
        select(func.count(Customer.id)).where(
            Customer.is_deleted == False,  # noqa: E712
            Customer.follow_up_status == FollowUpDisposition.AGENT_INTERVENTION_REQUIRED,
        )
    ) or 0

    followups_due_today = await db.scalar(
        select(func.count(Customer.id)).where(
            Customer.is_deleted == False,  # noqa: E712
            Customer.follow_up_date == today,
            Customer.follow_up_status == FollowUpDisposition.FOLLOW_UP_REQUIRED,
        )
    ) or 0

    # ── Unique customers who received any message today ──────────────────────
    customers_messaged_today = await db.scalar(
        select(func.count(func.distinct(WhatsAppMessage.customer_id))).where(
            WhatsAppMessage.created_at >= today_start,
        )
    ) or 0

    # ── Today's disposition counts (patients who received a message today) ──
    today_disposition_rows = await db.execute(
        select(Customer.follow_up_status, func.count(Customer.id))
        .where(
            Customer.is_deleted == False,  # noqa: E712
            Customer.id.in_(
                select(WhatsAppMessage.customer_id)
                .where(WhatsAppMessage.created_at >= today_start)
                .distinct()
            ),
        )
        .group_by(Customer.follow_up_status)
    )
    today_disp_map = {row[0]: row[1] for row in today_disposition_rows.all()}

    today_follow_up_required_count = today_disp_map.get(FollowUpDisposition.FOLLOW_UP_REQUIRED, 0)
    today_no_reply_count           = today_disp_map.get(FollowUpDisposition.NO_REPLY, 0)
    today_not_required_count       = today_disp_map.get(FollowUpDisposition.NOT_REQUIRED, 0)
    today_agent_intervention_count = today_disp_map.get(FollowUpDisposition.AGENT_INTERVENTION_REQUIRED, 0)

    # ── Completion rate (pure arithmetic) ───────────────────────────────────
    denominator = follow_up_required_count + no_reply_count + not_required_count + agent_intervention_count
    followup_completion_rate = (
        round((not_required_count / denominator) * 100, 1) if denominator > 0 else 0.0
    )

    # ── Specialty breakdown (Python-side aggregation) ────────────────────────
    specialty_rows = await db.execute(
        select(Customer.specialty, Customer.follow_up_status)
        .where(Customer.is_deleted == False, Customer.specialty.isnot(None))  # noqa: E712
    )
    specialty_map: dict = defaultdict(
        lambda: {"total": 0, "follow_up_required": 0, "not_required": 0, "no_reply": 0}
    )
    for spec, fus in specialty_rows.all():
        specialty_map[spec]["total"] += 1
        if fus == FollowUpDisposition.FOLLOW_UP_REQUIRED:
            specialty_map[spec]["follow_up_required"] += 1
        elif fus == FollowUpDisposition.NOT_REQUIRED:
            specialty_map[spec]["not_required"] += 1
        elif fus == FollowUpDisposition.NO_REPLY:
            specialty_map[spec]["no_reply"] += 1

    specialty_followup_breakdown = sorted(
        [SpecialtyFollowUpStat(specialty=k, **v) for k, v in specialty_map.items()],
        key=lambda x: x.total,
        reverse=True,
    )[:8]

    # ── Weekday distribution (Python-side) ──────────────────────────────────
    followup_date_rows = await db.execute(
        select(Customer.follow_up_date)
        .where(Customer.is_deleted == False, Customer.follow_up_date.isnot(None))  # noqa: E712
    )
    weekday_counter = {d: 0 for d in WEEKDAY_NAMES}
    for (d,) in followup_date_rows.all():
        if d is not None:
            weekday_counter[WEEKDAY_NAMES[d.weekday()]] += 1
    weekday_followups = [WeekdayCount(weekday=d, count=weekday_counter[d]) for d in WEEKDAY_NAMES]

    # ── Gender breakdown ─────────────────────────────────────────────────────
    gender_rows = await db.execute(
        select(Customer.gender, Customer.follow_up_status)
        .where(Customer.is_deleted == False, Customer.gender.isnot(None))  # noqa: E712
    )
    gender_map: dict = defaultdict(
        lambda: {"total": 0, "not_required_count": 0, "follow_up_required_count": 0}
    )
    for g, fus in gender_rows.all():
        gender_map[g]["total"] += 1
        if fus == FollowUpDisposition.NOT_REQUIRED:
            gender_map[g]["not_required_count"] += 1
        elif fus == FollowUpDisposition.FOLLOW_UP_REQUIRED:
            gender_map[g]["follow_up_required_count"] += 1

    gender_followup_breakdown = [
        GenderFollowUpStat(gender=k, **v) for k, v in gender_map.items()
    ]

    # ── Age bracket breakdown ────────────────────────────────────────────────
    age_rows = await db.execute(
        select(Customer.age, Customer.follow_up_status)
        .where(Customer.is_deleted == False, Customer.age.isnot(None))  # noqa: E712
    )
    bracket_map = {
        label: {"total": 0, "not_required_count": 0, "follow_up_required_count": 0}
        for label, _, _ in AGE_BRACKETS
    }
    for a, fus in age_rows.all():
        if a is None:
            continue
        for label, lo, hi in AGE_BRACKETS:
            if lo <= a <= hi:
                bracket_map[label]["total"] += 1
                if fus == FollowUpDisposition.NOT_REQUIRED:
                    bracket_map[label]["not_required_count"] += 1
                elif fus == FollowUpDisposition.FOLLOW_UP_REQUIRED:
                    bracket_map[label]["follow_up_required_count"] += 1
                break

    age_bracket_breakdown = [
        AgeBracketStat(bracket=label, **bracket_map[label]) for label, _, _ in AGE_BRACKETS
    ]

    return DashboardStats(
        total_customers=total or 0,
        pending_followups=pending or 0,
        sent_today=sent_today,
        delivered_today=delivered_today,
        read_today=read_today,
        replied_today=replied_today or 0,
        failed_today=failed_today,
        status_breakdown=status_breakdown,
        messages_last_7_days=messages_last_7_days,
        follow_up_required_count=follow_up_required_count,
        no_reply_count=no_reply_count,
        not_required_count=not_required_count,
        agent_intervention_count=agent_intervention_count,
        followups_due_today=followups_due_today,
        today_follow_up_required_count=today_follow_up_required_count,
        today_no_reply_count=today_no_reply_count,
        today_not_required_count=today_not_required_count,
        today_agent_intervention_count=today_agent_intervention_count,
        customers_messaged_today=customers_messaged_today,
        followup_completion_rate=followup_completion_rate,
        specialty_followup_breakdown=specialty_followup_breakdown,
        weekday_followups=weekday_followups,
        gender_followup_breakdown=gender_followup_breakdown,
        age_bracket_breakdown=age_bracket_breakdown,
    )
