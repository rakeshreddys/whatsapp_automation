import re
from datetime import date as date_type
from typing import Annotated, Any, Dict, List, Optional
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.deps import CurrentUser, ManagerUser
from app.database import get_db
from app.models.customer import Customer
from app.models.whatsapp import MessageStatus, WhatsAppMessage
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.customer import CustomerCreate, CustomerResponse, CustomerUpdate, UploadBatchResponse, UploadResultResponse, SendWhatsAppRequest, SendWhatsAppResponse, BulkSendRequest, BulkSendResponse, BulkSendResultItem
from app.models.conversation import ConversationMessage
from app.models.whatsapp import MessageDirection, MessageStatus
from app.services.audit_service import create_audit_log
from app.services.upload_service import process_upload_file
from app.services.whatsapp_service import whatsapp_service

router = APIRouter(prefix="/customers", tags=["Customers"])
settings = get_settings()


@router.get("", response_model=PaginatedResponse[CustomerResponse])
async def list_customers(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: CurrentUser,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=1000),
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    follow_up_status: Optional[str] = None,
    follow_up_date_from: Optional[str] = None,
    follow_up_date_to: Optional[str] = None,
    specialty: Optional[str] = None,
) -> PaginatedResponse[CustomerResponse]:
    def _apply_filters(q):
        q = q.where(Customer.is_deleted == False)  # noqa: E712
        if search:
            q = q.where(
                or_(
                    Customer.name.ilike(f"%{search}%"),
                    Customer.phone.ilike(f"%{search}%"),
                    Customer.policy_number.ilike(f"%{search}%"),
                )
            )
        if status_filter:
            q = q.where(Customer.status == status_filter)
        if follow_up_status:
            q = q.where(Customer.follow_up_status == follow_up_status)
        if follow_up_date_from:
            q = q.where(Customer.follow_up_date >= date_type.fromisoformat(follow_up_date_from))
        if follow_up_date_to:
            q = q.where(Customer.follow_up_date <= date_type.fromisoformat(follow_up_date_to))
        if specialty:
            q = q.where(Customer.specialty.ilike(f"%{specialty}%"))
        return q

    # Correlated subquery: most recent error_message for each customer
    last_error_sq = (
        select(WhatsAppMessage.error_message)
        .where(
            WhatsAppMessage.customer_id == Customer.id,
            WhatsAppMessage.status == MessageStatus.FAILED,
        )
        .order_by(WhatsAppMessage.created_at.desc())
        .limit(1)
        .correlate(Customer)
        .scalar_subquery()
    )

    count_query = _apply_filters(select(func.count(Customer.id)))
    total = await db.scalar(count_query)

    data_query = _apply_filters(select(Customer, last_error_sq.label("last_error")))
    data_query = data_query.order_by(Customer.created_at.desc()).offset((page - 1) * page_size).limit(page_size)

    result = await db.execute(data_query)
    rows = result.all()
    items = []
    for row in rows:
        customer = row[0]
        customer.last_error = row[1]  # attach last_error dynamically
        items.append(customer)

    pages = max(1, (total + page_size - 1) // page_size) if total else 1
    return PaginatedResponse(items=items, total=total or 0, page=page, page_size=page_size, pages=pages)


@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
async def create_customer(
    data: CustomerCreate,
    current_user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Customer:
    customer = Customer(**data.model_dump(), created_by=current_user.id)
    db.add(customer)
    await db.flush()
    await create_audit_log(db, "create_customer", "customer", str(customer.id), current_user.id)
    return customer


@router.get("/whatsapp-template-info", response_model=Dict[str, Any])
async def get_whatsapp_template_info(
    name: str,
    _: CurrentUser,
) -> Dict[str, Any]:
    """Fetch WhatsApp template component structure from Meta API so the UI knows
    how many header / body parameters to expect."""
    if not settings.WHATSAPP_ACCESS_TOKEN or not settings.WHATSAPP_BUSINESS_ACCOUNT_ID:
        raise HTTPException(status_code=503, detail="WhatsApp API not configured")

    url = (
        f"{settings.WHATSAPP_API_URL}/{settings.WHATSAPP_BUSINESS_ACCOUNT_ID}"
        f"/message_templates?name={name}&fields=name,components,status,language"
    )
    headers = {"Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}"}

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, headers=headers)
        data = resp.json()
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Meta API unreachable: {e}")

    if "error" in data:
        raise HTTPException(status_code=400, detail=str(data["error"]))

    templates = data.get("data", [])
    if not templates:
        return {"found": False, "components": []}

    raw_components = templates[0].get("components", [])
    parsed: List[Dict[str, Any]] = []
    for comp in raw_components:
        comp_type = comp.get("type", "").upper()
        fmt = comp.get("format", "TEXT").upper()
        text = comp.get("text", "")
        param_count = len(set(re.findall(r"\{\{\d+\}\}", text)))
        parsed.append({"type": comp_type, "format": fmt, "text": text, "param_count": param_count})

    return {
        "found": True,
        "name": templates[0].get("name"),
        "status": templates[0].get("status"),
        "language": templates[0].get("language"),
        "components": parsed,
    }


@router.get("/approved-templates")
async def get_approved_templates(_: CurrentUser) -> List[Dict[str, Any]]:
    """Return all APPROVED WhatsApp templates from the configured Meta account."""
    if not settings.WHATSAPP_ACCESS_TOKEN or not settings.WHATSAPP_BUSINESS_ACCOUNT_ID:
        raise HTTPException(status_code=503, detail="WhatsApp API not configured")

    url = (
        f"{settings.WHATSAPP_API_URL}/{settings.WHATSAPP_BUSINESS_ACCOUNT_ID}"
        f"/message_templates?fields=name,status,language&limit=100"
    )
    headers = {"Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}"}

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, headers=headers)
        data = resp.json()
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Meta API unreachable: {e}")

    return [
        {"name": t["name"], "language": t.get("language", "en"), "status": t["status"]}
        for t in data.get("data", [])
        if t.get("status") == "APPROVED"
    ]


@router.post("/bulk-send-whatsapp", response_model=BulkSendResponse)
async def bulk_send_whatsapp(
    body: BulkSendRequest,
    manager: ManagerUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> BulkSendResponse:
    """Send a WhatsApp template to all non-deleted customers whose follow_up_date matches."""
    result = await db.execute(
        select(Customer).where(
            Customer.is_deleted == False,  # noqa: E712
            Customer.follow_up_date == body.follow_up_date,
        )
    )
    customers = result.scalars().all()

    items: List[BulkSendResultItem] = []
    success = failed = 0

    for customer in customers:
        # Auto-fill params: {{1}} = patient name, {{2}} = follow-up date
        params = [customer.name, str(customer.follow_up_date or "")]
        try:
            msg = await whatsapp_service.send_template_message(
                db=db,
                customer=customer,
                template_name=body.template_name,
                template_params=params,
                language_code=body.language_code,
            )
            # Log to conversation history
            if msg.status != MessageStatus.PENDING:
                db.add(ConversationMessage(
                    customer_id=customer.id,
                    wamid=msg.wamid,
                    direction=MessageDirection.OUTBOUND,
                    content=f"[Bulk: {body.template_name}]",
                    message_type="template",
                ))
            if msg.status == MessageStatus.SENT:
                success += 1
                items.append(BulkSendResultItem(customer_name=customer.name, phone=customer.phone, status="sent"))
            else:
                failed += 1
                items.append(BulkSendResultItem(customer_name=customer.name, phone=customer.phone, status="failed", error_message=msg.error_message))
        except Exception as exc:
            failed += 1
            items.append(BulkSendResultItem(customer_name=customer.name, phone=customer.phone, status="failed", error_message=str(exc)))

    await create_audit_log(db, "bulk_whatsapp_send", "customers", str(body.follow_up_date), manager.id)
    return BulkSendResponse(total=len(customers), success_count=success, failed_count=failed, results=items)


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: UUID,
    _: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Customer:
    result = await db.execute(
        select(Customer).where(Customer.id == customer_id, Customer.is_deleted == False)  # noqa: E712
    )
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return customer


@router.patch("/{customer_id}", response_model=CustomerResponse)
async def update_customer(
    customer_id: UUID,
    data: CustomerUpdate,
    current_user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> Customer:
    result = await db.execute(
        select(Customer).where(Customer.id == customer_id, Customer.is_deleted == False)  # noqa: E712
    )
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    for field, value in data.model_dump(exclude_unset=True, mode='json').items():
        setattr(customer, field, value)
    await db.flush()
    await db.refresh(customer)   # reload server-side updated_at so response serialises correctly
    return customer


@router.delete("/{customer_id}", response_model=MessageResponse)
async def delete_customer(
    customer_id: UUID,
    manager: ManagerUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> MessageResponse:
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    customer.soft_delete()
    await db.flush()
    return MessageResponse(message="Customer deleted")


@router.post("/{customer_id}/send-whatsapp", response_model=SendWhatsAppResponse)
async def manual_send_whatsapp(
    customer_id: UUID,
    body: SendWhatsAppRequest,
    manager: ManagerUser,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> SendWhatsAppResponse:
    """Manually send a WhatsApp message to a customer — template or direct text (Manager/Admin only)."""
    result = await db.execute(
        select(Customer).where(Customer.id == customer_id, Customer.is_deleted == False)  # noqa: E712
    )
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    if body.message_type == "text":
        if not body.text_body or not body.text_body.strip():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="text_body is required for direct messages")
        msg = await whatsapp_service.send_text_message(
            db=db,
            customer=customer,
            text_body=body.text_body.strip(),
        )
        chat_content = body.text_body.strip()
        chat_type = "text"
    else:
        template = body.template_name or customer.template_name
        if not template:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No template name provided and customer has no default template")
        # customer.template_params is stored as a dict; whatsapp_service expects list[str]
        params = body.template_params
        if params is None and isinstance(customer.template_params, list):
            params = customer.template_params
        msg = await whatsapp_service.send_template_message(
            db=db,
            customer=customer,
            template_name=template,
            template_params=params,
            named_params=body.named_params,
            header_params=body.header_params,
            language_code=body.language_code,
        )
        chat_content = f"[Template: {template}]"
        all_named = list(body.named_params.values()) if body.named_params else []
        all_params = list(body.header_params or []) + list(params or []) + all_named
        if all_params:
            chat_content += f" — {', '.join(str(p) for p in all_params)}"
        chat_type = "template"

    # Always log manual sends to conversation history so they appear in chat
    if msg.status != MessageStatus.PENDING:
        conv_msg = ConversationMessage(
            customer_id=customer.id,
            wamid=msg.wamid,
            direction=MessageDirection.OUTBOUND,
            content=chat_content,
            message_type=chat_type,
        )
        db.add(conv_msg)
        await db.flush()

    await create_audit_log(
        db,
        action="manual_whatsapp_send",
        resource_type="customer",
        resource_id=str(customer_id),
        user_id=manager.id,
    )
    return SendWhatsAppResponse(
        message_id=str(msg.id),
        status=msg.status.value,
        wamid=msg.wamid,
        error_message=msg.error_message,
    )


@router.post("/upload", response_model=UploadResultResponse)
async def upload_customers(
    current_user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
    file: UploadFile = File(...),
) -> UploadResultResponse:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No filename provided")
    ext = "." + file.filename.lower().rsplit(".", 1)[-1]
    if ext not in settings.ALLOWED_UPLOAD_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Allowed extensions: {settings.ALLOWED_UPLOAD_EXTENSIONS}",
        )
    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File too large")

    try:
        batch = await process_upload_file(db, content, file.filename, current_user.id)
        await create_audit_log(db, "upload_customers", "batch", str(batch.id), current_user.id)
        return UploadResultResponse(
            batch=batch,
            message=f"Uploaded {batch.valid_rows} valid, {batch.invalid_rows} invalid rows",
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
