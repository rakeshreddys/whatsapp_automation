from datetime import date
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import CurrentUser
from app.database import get_db
from app.models.customer import Customer
from app.services.report_service import generate_csv_report, generate_excel_report, generate_pdf_report

router = APIRouter(prefix="/reports", tags=["Reports"])


async def _fetch_customer_rows(
    db: AsyncSession,
    status_filter: Optional[str] = None,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
) -> list[dict]:
    query = select(Customer).where(Customer.is_deleted == False)  # noqa: E712
    if status_filter:
        query = query.where(Customer.status == status_filter)
    if from_date:
        query = query.where(Customer.follow_up_date >= from_date)
    if to_date:
        query = query.where(Customer.follow_up_date <= to_date)
    result = await db.execute(query.order_by(Customer.created_at.desc()))
    rows = []
    for c in result.scalars().all():
        rows.append(
            {
                "name": c.name,
                "phone": c.phone,
                "email": c.email or "",
                "policy_number": c.policy_number or "",
                "follow_up_date": str(c.follow_up_date) if c.follow_up_date else "",
                "status": c.status.value,
                "template_name": c.template_name or "",
                "created_at": c.created_at.isoformat(),
            }
        )
    return rows


@router.get("/customers/excel")
async def export_customers_excel(
    _: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: Optional[str] = None,
) -> Response:
    rows = await _fetch_customer_rows(db, status_filter)
    content = generate_excel_report(rows, "Customers")
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=customers_report.xlsx"},
    )


@router.get("/customers/csv")
async def export_customers_csv(
    _: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: Optional[str] = None,
) -> Response:
    rows = await _fetch_customer_rows(db, status_filter)
    return Response(
        content=generate_csv_report(rows),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=customers_report.csv"},
    )


@router.get("/customers/pdf")
async def export_customers_pdf(
    _: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: Optional[str] = Query(None),
) -> Response:
    rows = await _fetch_customer_rows(db, status_filter)
    content = generate_pdf_report("Customer Follow-up Report", rows)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=customers_report.pdf"},
    )
