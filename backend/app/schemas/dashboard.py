from typing import Any, Dict, List, Union

from pydantic import BaseModel


class StatusCount(BaseModel):
    status: str
    count: int


class SpecialtyFollowUpStat(BaseModel):
    specialty: str
    total: int
    follow_up_required: int
    not_required: int
    no_reply: int


class WeekdayCount(BaseModel):
    weekday: str   # "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"
    count: int


class GenderFollowUpStat(BaseModel):
    gender: str
    total: int
    not_required_count: int
    follow_up_required_count: int


class AgeBracketStat(BaseModel):
    bracket: str   # "0-17", "18-30", "31-45", "46-60", "61+"
    total: int
    not_required_count: int
    follow_up_required_count: int


class DashboardStats(BaseModel):
    total_customers: int
    pending_followups: int
    sent_today: int
    delivered_today: int
    read_today: int
    replied_today: int
    failed_today: int
    status_breakdown: List[StatusCount]
    messages_last_7_days: List[Dict[str, Any]]  # {"date": "2026-05-19", "count": 5}
    # Follow-up disposition counts
    follow_up_required_count: int = 0
    no_reply_count: int = 0
    not_required_count: int = 0
    agent_intervention_count: int = 0
    followups_due_today: int = 0
    # Today's disposition counts (follow_up_date == today)
    today_follow_up_required_count: int = 0
    today_no_reply_count: int = 0
    today_not_required_count: int = 0
    today_agent_intervention_count: int = 0
    customers_messaged_today: int = 0
    # Analytics
    followup_completion_rate: float = 0.0
    specialty_followup_breakdown: List[SpecialtyFollowUpStat] = []
    weekday_followups: List[WeekdayCount] = []
    gender_followup_breakdown: List[GenderFollowUpStat] = []
    age_bracket_breakdown: List[AgeBracketStat] = []
