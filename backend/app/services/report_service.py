from __future__ import annotations

import io
from datetime import date
from typing import Any, List

import pandas as pd
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def generate_excel_report(rows: List[dict[str, Any]], sheet_name: str = "Report") -> bytes:
    df = pd.DataFrame(rows)
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name=sheet_name)
    output.seek(0)
    return output.getvalue()


def generate_csv_report(rows: List[dict[str, Any]]) -> bytes:
    df = pd.DataFrame(rows)
    return df.to_csv(index=False).encode("utf-8")


def generate_pdf_report(
    title: str,
    rows: List[dict[str, Any]],
    columns: List[str] | None = None,
) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter)
    styles = getSampleStyleSheet()
    elements = [Paragraph(title, styles["Title"]), Spacer(1, 12)]

    if not rows:
        elements.append(Paragraph("No data available.", styles["Normal"]))
    else:
        cols = columns or list(rows[0].keys())
        table_data = [cols] + [[str(row.get(c, "")) for c in cols] for row in rows]
        table = Table(table_data, repeatRows=1)
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1976d2")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f5f5f5")]),
                ]
            )
        )
        elements.append(table)

    elements.append(Spacer(1, 12))
    elements.append(Paragraph(f"Generated: {date.today().isoformat()}", styles["Normal"]))
    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
