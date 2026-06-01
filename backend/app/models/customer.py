from __future__ import annotations
from typing import Optional

import enum
import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.base import SoftDeleteMixin, TimestampMixin, UUIDMixin


class CustomerStatus(str, enum.Enum):
    PENDING = "pending"
    SCHEDULED = "scheduled"
    SENT = "sent"
    DELIVERED = "delivered"
    READ = "read"
    REPLIED = "replied"
    FAILED = "failed"
    OPTED_OUT = "opted_out"


class FollowUpDisposition(str, enum.Enum):
    FOLLOW_UP_REQUIRED          = "follow_up_required"
    NO_REPLY                    = "no_reply_from_customer"
    NOT_REQUIRED                = "not_required"
    AGENT_INTERVENTION_REQUIRED = "agent_intervention_required"  # AI cannot decide


class Customer(Base, UUIDMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "customers"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    policy_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    follow_up_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True, index=True)
    follow_up_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    follow_up_status: Mapped[Optional[FollowUpDisposition]] = mapped_column(
        String(30), nullable=True, index=True
    )
    template_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    template_params: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    status: Mapped[CustomerStatus] = mapped_column(
        Enum(CustomerStatus), default=CustomerStatus.PENDING, nullable=False, index=True
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    specialty: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    gender: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    age: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    extra_data: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)

    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    upload_batch_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("customer_upload_batches.id"), nullable=True
    )

    created_by_user = relationship("User", back_populates="created_customers", foreign_keys=[created_by])
    upload_batch = relationship("CustomerUploadBatch", back_populates="customers")
    follow_up_records = relationship("FollowUpRecord", back_populates="customer")
    messages = relationship("WhatsAppMessage", back_populates="customer")
    conversations = relationship("ConversationMessage", back_populates="customer")


class CustomerUploadBatch(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "customer_upload_batches"

    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    total_rows: Mapped[int] = mapped_column(Integer, default=0)
    valid_rows: Mapped[int] = mapped_column(Integer, default=0)
    invalid_rows: Mapped[int] = mapped_column(Integer, default=0)
    errors: Mapped[Optional[list]] = mapped_column(JSONB, nullable=True)
    uploaded_by: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    customers = relationship("Customer", back_populates="upload_batch")
