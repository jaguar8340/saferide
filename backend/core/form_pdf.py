"""A4 PDF of a filled-in questionnaire (Formular) – letterhead, questions + answers, signatures."""
from __future__ import annotations

import base64
import html
from io import BytesIO
from typing import Dict, List

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import Image, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from routers.invoice_pdf import _load_logo

NAVY = colors.HexColor("#0f172a")
MUTED = colors.HexColor("#64748b")
ACCENT = colors.HexColor("#ff5a36")
LINE = colors.HexColor("#e2e8f0")

S_TITLE = ParagraphStyle("t", fontName="Helvetica-Bold", fontSize=18, leading=22, textColor=NAVY, spaceAfter=4)
S_META = ParagraphStyle("m", fontName="Helvetica", fontSize=9, leading=12, textColor=MUTED)
S_DESC = ParagraphStyle("d", fontName="Helvetica", fontSize=9.5, leading=13, textColor=NAVY)
S_Q = ParagraphStyle("q", fontName="Helvetica-Bold", fontSize=10, leading=13, textColor=NAVY)
S_HELP = ParagraphStyle("h", fontName="Helvetica-Oblique", fontSize=8.5, leading=11, textColor=MUTED)
S_A = ParagraphStyle("a", fontName="Helvetica", fontSize=10, leading=14, textColor=NAVY)
S_EMPTY = ParagraphStyle("e", parent=S_A, textColor=MUTED, fontName="Helvetica-Oblique")


def _p(text: str, style) -> Paragraph:
    return Paragraph(html.escape(text or "").replace("\n", "<br/>"), style)


def _signature(data_url: str, max_w: float = 70 * mm) -> Image | None:
    try:
        raw = base64.b64decode(data_url.split(",", 1)[1])
        reader = ImageReader(BytesIO(raw))
        w, h = reader.getSize()
        scale = max_w / float(w)
        return Image(BytesIO(raw), width=max_w, height=h * scale)
    except Exception:  # noqa: BLE001
        return None


def _answer_flowables(q: dict, value) -> List:
    t = q.get("type")
    if t == "signature":
        img = _signature(value) if isinstance(value, str) and value.startswith("data:image") else None
        if not img:
            return [_p("— keine Unterschrift —", S_EMPTY)]
        tbl = Table([[img]], colWidths=[72 * mm])
        tbl.setStyle(TableStyle([("LINEBELOW", (0, 0), (-1, -1), 0.6, NAVY), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
        return [tbl]
    if t == "multi":
        items = [v for v in (value or []) if v]
        if not items:
            return [_p("— keine Auswahl —", S_EMPTY)]
        return [_p("•  " + v, S_A) for v in items]
    text = (value or "").strip() if isinstance(value, str) else ""
    return [_p(text, S_A)] if text else [_p("— keine Antwort —", S_EMPTY)]


def build_form_pdf(*, settings: dict, form: dict, answers: Dict, student: dict,
                   filled_by: str, completed_label: str) -> bytes:
    buf = BytesIO()
    business = settings.get("business_name") or "Fahrschule Safe Ride"
    address = " · ".join(x for x in [
        settings.get("address_line1"), f"{settings.get('zip', '')} {settings.get('city', '')}".strip(),
        settings.get("phone"), settings.get("website"),
    ] if x)
    logo = _load_logo(settings)

    def on_page(c, doc):
        w, h = A4
        if logo:
            lw, lh = logo.getSize()
            dh = 13 * mm
            c.drawImage(logo, 18 * mm, h - 12 * mm - dh, width=dh * lw / lh, height=dh, mask="auto")
        c.setFillColor(NAVY)
        c.setFont("Helvetica-Bold", 10)
        c.drawRightString(w - 18 * mm, h - 15 * mm, business)
        c.setFont("Helvetica", 7.5)
        c.setFillColor(MUTED)
        c.drawRightString(w - 18 * mm, h - 19.5 * mm, address)
        c.setStrokeColor(ACCENT)
        c.setLineWidth(1.2)
        c.line(18 * mm, h - 28 * mm, w - 18 * mm, h - 28 * mm)
        c.setFont("Helvetica", 7.5)
        c.drawString(18 * mm, 10 * mm, f"Online ausgefüllt · {completed_label}")
        c.drawRightString(w - 18 * mm, 10 * mm, f"Seite {doc.page}")

    doc = SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=36 * mm, bottomMargin=18 * mm,
        title=form.get("title", "Formular"), author=business,
    )
    name = f"{student.get('first_name', '')} {student.get('last_name', '')}".strip()
    story: List = [
        _p(form.get("title", "Formular"), S_TITLE),
        _p(f"Schüler:in: {name}   ·   Ausgefüllt von: {filled_by}   ·   {completed_label}", S_META),
        Spacer(1, 4 * mm),
    ]
    if form.get("description"):
        story += [_p(form["description"], S_DESC), Spacer(1, 4 * mm)]

    for i, q in enumerate(form.get("questions", []), 1):
        block = [_p(f"{i}. {q.get('label', '')}", S_Q)]
        if q.get("help"):
            block.append(_p(q["help"], S_HELP))
        block.append(Spacer(1, 1.5 * mm))
        block += _answer_flowables(q, answers.get(q.get("id")))
        block.append(Spacer(1, 2.5 * mm))
        sep = Table([[""]], colWidths=[doc.width], rowHeights=[0.1])
        sep.setStyle(TableStyle([("LINEABOVE", (0, 0), (-1, -1), 0.4, LINE)]))
        block += [sep, Spacer(1, 3 * mm)]
        story.append(KeepTogether(block))

    doc.build(story, onFirstPage=on_page, onLaterPages=on_page)
    return buf.getvalue()
