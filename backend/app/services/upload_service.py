import io
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

import pandas as pd
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.customer import Customer, CustomerStatus, CustomerUploadBatch
from app.schemas.customer import CustomerCreate

REQUIRED_COLUMNS = {"name", "phone"}
OPTIONAL_COLUMNS = {
    "email",
    "policy_number",
    "follow_up_date",
    "template_name",
    "notes",
    "specialty",
    "gender",
    "age",
}


def _normalize_columns(df: pd.DataFrame) -> pd.DataFrame:
    df.columns = [str(c).strip().lower().replace(" ", "_") for c in df.columns]
    return df


def _parse_age(val: Any) -> Any:
    """Return an integer age (1–150) or None."""
    try:
        if pd.isna(val) or val is None or val == "":
            return None
    except (TypeError, ValueError):
        pass
    try:
        age = int(float(str(val).strip()))
        return age if 1 <= age <= 150 else None
    except (ValueError, TypeError):
        return None


def _parse_date(val: Any) -> Any:
    if pd.isna(val) or val is None or val == "":
        return None
    if isinstance(val, datetime):
        return val.date()
    try:
        return pd.to_datetime(val).date()
    except Exception:
        return None


async def process_upload_file(
    db: AsyncSession,
    file_content: bytes,
    filename: str,
    user_id: UUID,
) -> CustomerUploadBatch:
    ext = filename.lower().split(".")[-1]
    if ext == "csv":
        df = pd.read_csv(io.BytesIO(file_content))
    else:
        df = pd.read_excel(io.BytesIO(file_content))

    df = _normalize_columns(df)
    missing = REQUIRED_COLUMNS - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(missing)}")

    batch = CustomerUploadBatch(
        filename=filename,
        total_rows=len(df),
        uploaded_by=user_id,
        errors=[],
    )
    db.add(batch)
    await db.flush()

    valid_count = 0
    invalid_count = 0
    errors: list[dict[str, Any]] = []

    for idx, row in df.iterrows():
        row_num = int(idx) + 2
        try:
            data = {
                "name": str(row["name"]).strip(),
                "phone": str(row["phone"]).strip(),
                "email": str(row.get("email", "")).strip() or None if "email" in df.columns else None,
                "policy_number": (
                    str(row.get("policy_number", "")).strip() or None
                    if "policy_number" in df.columns
                    else None
                ),
                "follow_up_date": _parse_date(row.get("follow_up_date")) if "follow_up_date" in df.columns else None,
                "template_name": (
                    str(row.get("template_name", "")).strip() or None
                    if "template_name" in df.columns
                    else None
                ),
                "notes": str(row.get("notes", "")).strip() or None if "notes" in df.columns else None,
                "specialty": (
                    str(row.get("specialty", "")).strip() or None
                    if "specialty" in df.columns
                    else None
                ),
                "gender": (
                    str(row.get("gender", "")).strip() or None
                    if "gender" in df.columns
                    else None
                ),
                "age": _parse_age(row.get("age")) if "age" in df.columns else None,
            }
            validated = CustomerCreate(**data)
            customer = Customer(
                name=validated.name,
                phone=validated.phone,
                email=validated.email,
                policy_number=validated.policy_number,
                follow_up_date=validated.follow_up_date,
                template_name=validated.template_name,
                notes=validated.notes,
                specialty=validated.specialty,
                gender=validated.gender,
                age=validated.age,
                status=CustomerStatus.PENDING,
                created_by=user_id,
                upload_batch_id=batch.id,
            )
            db.add(customer)
            valid_count += 1
        except Exception as e:
            invalid_count += 1
            errors.append({"row": row_num, "error": str(e)})

    batch.valid_rows = valid_count
    batch.invalid_rows = invalid_count
    batch.errors = errors if errors else None
    batch.completed_at = datetime.now(timezone.utc)
    await db.flush()
    return batch
