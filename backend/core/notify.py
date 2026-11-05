"""Admin notification mail for new public submissions (booking, contact, VKU)."""
from __future__ import annotations

import asyncio
import html
import logging
import os
import re
from datetime import datetime
from typing import List, Optional, Sequence, Tuple
from zoneinfo import ZoneInfo

from fastapi import HTTPException

from core.email import build_smtp_config, send_email

log = logging.getLogger("notify")
EMAIL_RE = re.compile(r"^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$")


def split_recipients(raw: str) -> Tuple[List[str], List[str]]:
    """Return (valid, invalid) addresses from a comma/semicolon/space separated string."""
    valid: List[str] = []
    invalid: List[str] = []
    for part in re.split(r"[,;\s]+", raw or ""):
        p = part.strip()
        if not p:
            continue
        if not EMAIL_RE.match(p):
            invalid.append(p)
        elif p.lower() not in (v.lower() for v in valid):
            valid.append(p)
    return valid, invalid


def now_ch() -> str:
    return datetime.now(ZoneInfo("Europe/Zurich")).strftime("%d.%m.%Y, %H:%M")


def public_url(path: str) -> str:
    base = (os.environ.get("PUBLIC_SITE_URL") or "").rstrip("/")
    return f"{base}{path}" if base else ""


def _render(title: str, rows: Sequence[Tuple[str, str]], admin_tab: str) -> Tuple[str, str]:
    rows = [(k, str(v)) for k, v in rows if v]
    link = public_url(f"/admin?tab={admin_tab}")
    cells = "".join(
        "<tr><td style='padding:7px 16px 7px 0;color:#64748b;vertical-align:top;white-space:nowrap'>"
        f"{html.escape(k)}</td><td style='padding:7px 0;color:#0f172a'>"
        f"{html.escape(v).replace(chr(10), '<br>')}</td></tr>"
        for k, v in rows
    )
    button = (
        f"<p style='margin:24px 0 0'><a href='{html.escape(link)}' style='background:#ff5a36;color:#fff;"
        "text-decoration:none;padding:10px 18px;border-radius:999px;font-weight:600;font-size:13px'>"
        "Im Admin öffnen</a></p>"
        if link else ""
    )
    body_html = (
        "<div style='font-family:Helvetica,Arial,sans-serif;font-size:14px;max-width:560px'>"
        f"<h2 style='margin:0 0 16px;color:#0f172a'>{html.escape(title)}</h2>"
        f"<table style='border-collapse:collapse;font-size:14px'>{cells}</table>{button}"
        "<p style='margin-top:28px;color:#94a3b8;font-size:12px'>Automatische Benachrichtigung · "
        "Antworten geht direkt an die Absenderin / den Absender.</p></div>"
    )
    body_text = f"{title}\n\n" + "\n".join(f"{k}: {v}" for k, v in rows)
    if link:
        body_text += f"\n\nIm Admin öffnen: {link}"
    return body_html, body_text


async def send_admin_notification(
    *,
    subject: str,
    title: str,
    rows: Sequence[Tuple[str, str]],
    admin_tab: str,
    reply_to: Optional[str] = None,
    raise_errors: bool = False,
) -> List[str]:
    """Mail every address in BusinessSettings.notification_emails. Never raises unless raise_errors."""
    from routers.business_settings import get_or_create_settings

    def fail(msg: str) -> List[str]:
        if raise_errors:
            raise HTTPException(status_code=400, detail=msg)
        log.warning("admin notification skipped: %s", msg)
        return []

    settings = await get_or_create_settings()
    recipients, _ = split_recipients(settings.get("notification_emails", ""))
    if not recipients:
        return fail("Keine Benachrichtigungs-Adresse hinterlegt")
    cfg = build_smtp_config(settings)
    from_email = (
        settings.get("smtp_from_email") or settings.get("smtp_username") or settings.get("resend_from_email") or ""
    )
    if not (cfg["host"] or cfg["resend_api_key"]) or not from_email:
        return fail("E-Mail-Versand ist nicht eingerichtet (Mail → E-Mail Einstellungen)")
    from_name = settings.get("smtp_from_name") or settings.get("business_name") or "Fahrschule Safe Ride"
    body_html, body_text = _render(title, rows, admin_tab)

    errors: List[str] = []
    for to in recipients:
        try:
            await asyncio.to_thread(
                send_email,
                cfg,
                to=to,
                subject=subject,
                body_text=body_text,
                body_html=body_html,
                from_email=from_email,
                from_name=from_name,
                reply_to=reply_to,
            )
        except Exception as e:  # noqa: BLE001
            detail = getattr(e, "detail", None) or str(e)
            log.warning("admin notification to %s failed: %s", to, detail)
            errors.append(f"{to}: {detail}")
    if errors and raise_errors:
        raise HTTPException(status_code=400, detail="; ".join(errors))
    return recipients
