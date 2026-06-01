from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.models.customer import CustomerStatus, FollowUpDisposition
from app.schemas.common import ORMBase, TimestampSchema


class CustomerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    phone: str = Field(min_length=10, max_length=20)
    email: Optional[str] = None
    policy_number: Optional[str] = None
    follow_up_date: Optional[date] = None
    follow_up_time: Optional[datetime] = None
    follow_up_status: Optional[FollowUpDisposition] = None
    template_name: Optional[str] = None
    template_params: Optional[Dict[str, Any]] = None
    notes: Optional[str] = None
    specialty: Optional[str] = Field(None, max_length=100)
    gender: Optional[str] = Field(None, max_length=10)
    age: Optional[int] = Field(None, ge=1, le=150)
    extra_data: Optional[Dict[str, Any]] = None

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, v: str) -> str:
        digits = "".join(c for c in v if c.isdigit())
        if len(digits) < 10:
            raise ValueError("Phone must have at least 10 digits")
        return digits


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    policy_number: Optional[str] = None
    follow_up_date: Optional[date] = None
    follow_up_time: Optional[datetime] = None
    follow_up_status: Optional[FollowUpDisposition] = None
    template_name: Optional[str] = None
    template_params: Optional[Dict[str, Any]] = None
    status: Optional[CustomerStatus] = None
    notes: Optional[str] = None
    specialty: Optional[str] = Field(None, max_length=100)
    gender: Optional[str] = Field(None, max_length=10)
    age: Optional[int] = Field(None, ge=1, le=150)


class CustomerResponse(TimestampSchema):
    id: UUID
    name: str
    phone: str
    email: Optional[str]
    policy_number: Optional[str]
    follow_up_date: Optional[date]
    follow_up_time: Optional[datetime] = None
    follow_up_status: Optional[FollowUpDisposition] = None
    template_name: Optional[str]
    template_params: Optional[Dict[str, Any]]
    status: CustomerStatus
    notes: Optional[str]
    specialty: Optional[str] = None
    gender: Optional[str] = None
    age: Optional[int] = None
    last_error: Optional[str] = None
    is_deleted: bool


class UploadBatchResponse(ORMBase):
    id: UUID
    filename: str
    total_rows: int
    valid_rows: int
    invalid_rows: int
    errors: Optional[List[Dict[str, Any]]]
    created_at: datetime
    completed_at: Optional[datetime]


class UploadResultResponse(BaseModel):
    batch: UploadBatchResponse
    message: str


class SendWhatsAppRequest(BaseModel):
    message_type: Literal["template", "text"] = "template"
    # Template fields (used when message_type == "template")
    template_name: Optional[str] = None        # falls back to customer.template_name
    header_params: Optional[List[str]] = None  # header component {{1}}, {{2}} ...
    template_params: Optional[List[str]] = None  # positional body params {{1}}, {{2}} ...
    named_params: Optional[Dict[str, str]] = None  # named body params e.g. {"date": "28/05/2026"}
    language_code: str = "en"
    # Direct text field (used when message_type == "text")
    text_body: Optional[str] = None


class SendWhatsAppResponse(BaseModel):
    message_id: str
    status: str
    wamid: Optional[str] = None
    error_message: Optional[str] = None


# ── Bulk send ────────────────────────────────────────────────────────────────

class BulkSendRequest(BaseModel):
    follow_up_date: date        # filter customers by this follow-up date
    template_name: str          # approved WhatsApp template name
    language_code: str = "en"   # template language code (e.g. "en", "en_US")


class BulkSendResultItem(BaseModel):
    customer_name: str
    phone: str
    status: str                 # "sent" | "failed"
    error_message: Optional[str] = None


class BulkSendResponse(BaseModel):
    total: int
    success_count: int
    failed_count: int
    results: List[BulkSendResultItem]
