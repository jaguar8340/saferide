"""Formulare (questionnaires): admin builds forms, sends a link to a student/guardian,
the answers are stored as a PDF in the student's documents.

Admin:   GET/POST /forms · PATCH/DELETE /forms/{id} · POST /forms/{id}/send/{student_id}
         GET /students/{student_id}/form-requests
Public:  GET/POST /forms-public/{token}
Portal:  GET /portal/forms
"""
from __future__ import annotations

import asyncio
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Literal, Union
from zoneinfo import ZoneInfo

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

from core.activity import log_activity
from core.db import db
from core.email import build_smtp_config, send_email
from core.form_pdf import build_form_pdf
from core.notify import send_admin_notification
from core.security import get_current_admin, get_current_student
from core.storage import APP_NAME, put_object
from models.schemas import StudentDocument
from routers.business_settings import get_or_create_settings
from routers.portal_auth import _portal_public_url

router = APIRouter(tags=["forms"])

QuestionType = Literal["text", "textarea", "choice", "multi", "signature"]
TOKEN_DAYS = 30
MAX_SIGNATURE_CHARS = 800_000
MAX_LEN = {"text": 1000, "textarea": 10000}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Question(BaseModel):
    id: str = Field(default_factory=lambda: uuid.uuid4().hex[:10], max_length=40)
    type: QuestionType
    label: str = Field(..., min_length=1, max_length=500)
    help: str = Field("", max_length=1000)
    required: bool = False
    options: List[str] = Field(default_factory=list, max_length=50)

    @field_validator("options")
    @classmethod
    def _clean(cls, v: List[str]) -> List[str]:
        return list(dict.fromkeys(o.strip()[:200] for o in v if o and o.strip()))


class FormIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=150)
    description: str = Field("", max_length=3000)
    questions: List[Question] = Field(default_factory=list, max_length=100)
    active: bool = True

    @field_validator("questions")
    @classmethod
    def _check(cls, qs: List[Question]) -> List[Question]:
        for q in qs:
            if q.type in ("choice", "multi") and len(q.options) < 2:
                raise ValueError(f"Frage „{q.label}“ braucht mindestens 2 Antwort-Möglichkeiten")
            if q.type not in ("choice", "multi"):
                q.options = []
        if len({q.id for q in qs}) != len(qs):
            raise ValueError("Doppelte Fragen-ID")
        return qs


class SubmitIn(BaseModel):
    answers: Dict[str, Union[str, List[str]]] = Field(default_factory=dict)


def _public_form(form: dict) -> dict:
    return {k: form.get(k) for k in ("id", "title", "description", "questions", "active", "created_at", "updated_at")}


# --------------------------------------------------------------------------- admin: forms

@router.get("/forms")
async def list_forms(admin=Depends(get_current_admin)):
    forms = await db.forms.find({"archived": {"$ne": True}}, {"_id": 0}).sort("created_at", 1).to_list(200)
    stats = {r["_id"]: r for r in await db.form_requests.aggregate([
        {"$group": {"_id": "$form_id",
                    "pending": {"$sum": {"$cond": [{"$eq": ["$status", "pending"]}, 1, 0]}},
                    "completed": {"$sum": {"$cond": [{"$eq": ["$status", "completed"]}, 1, 0]}}}},
    ]).to_list(500)}
    for f in forms:
        s = stats.get(f["id"], {})
        f["stats"] = {"pending": s.get("pending", 0), "completed": s.get("completed", 0)}
    return forms


@router.post("/forms")
async def create_form(payload: FormIn, admin=Depends(get_current_admin)):
    doc = {"id": str(uuid.uuid4()), **payload.model_dump(), "archived": False,
           "created_at": _now(), "updated_at": _now(), "created_by": admin.get("email", "")}
    await db.forms.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.patch("/forms/{form_id}")
async def update_form(form_id: str, payload: FormIn, admin=Depends(get_current_admin)):
    res = await db.forms.find_one_and_update(
        {"id": form_id, "archived": {"$ne": True}},
        {"$set": {**payload.model_dump(), "updated_at": _now()}},
        projection={"_id": 0}, return_document=True,
    )
    if not res:
        raise HTTPException(404, "Formular nicht gefunden")
    return res


@router.delete("/forms/{form_id}")
async def archive_form(form_id: str, admin=Depends(get_current_admin)):
    """Soft delete – already filled-in PDFs stay with the students."""
    res = await db.forms.update_one({"id": form_id}, {"$set": {"archived": True, "active": False, "updated_at": _now()}})
    if not res.matched_count:
        raise HTTPException(404, "Formular nicht gefunden")
    await db.form_requests.update_many({"form_id": form_id, "status": "pending"}, {"$set": {"status": "cancelled"}})
    return {"ok": True}


# --------------------------------------------------------------------------- admin: send

def _send_mail(settings: dict, *, to: str, subject: str, body: str) -> tuple[bool, str]:
    cfg = build_smtp_config(settings)
    if not (cfg.get("host") or cfg.get("resend_api_key")):
        return False, "Mailversand nicht eingerichtet – Link wurde erstellt"
    business = settings.get("business_name") or "Fahrschule Safe Ride"
    try:
        send_email(cfg, to=to, subject=subject, body_text=body,
                   from_email=settings.get("smtp_from_email") or settings.get("smtp_username") or settings.get("resend_from_email") or "no-reply@saferide.ch",
                   from_name=settings.get("smtp_from_name") or business)
        return True, ""
    except HTTPException as e:
        return False, str(e.detail)
    except Exception as e:  # noqa: BLE001
        return False, str(e)


@router.post("/forms/{form_id}/send/{student_id}")
async def send_form(
    form_id: str, student_id: str,
    target: Literal["student", "guardian"] = Query("student"),
    admin=Depends(get_current_admin),
):
    form = await db.forms.find_one({"id": form_id, "archived": {"$ne": True}}, {"_id": 0})
    if not form:
        raise HTTPException(404, "Formular nicht gefunden")
    if not form.get("questions"):
        raise HTTPException(400, "Das Formular hat noch keine Fragen")
    student = await db.students.find_one({"id": student_id}, {"_id": 0})
    if not student:
        raise HTTPException(404, "Schüler nicht gefunden")
    if target == "guardian":
        email, name = (student.get("guardian_email") or "").strip(), (student.get("guardian_name") or "").strip()
        if not email:
            raise HTTPException(400, "Keine E-Mail-Adresse für Erziehungsberechtigte hinterlegt")
    else:
        email, name = (student.get("email") or "").strip(), (student.get("first_name") or "").strip()
        if not email:
            raise HTTPException(400, "Schüler hat keine E-Mail-Adresse")

    expires = (datetime.now(timezone.utc) + timedelta(days=TOKEN_DAYS)).isoformat()
    existing = await db.form_requests.find_one(
        {"form_id": form_id, "student_id": student_id, "target": target, "status": "pending"}, {"_id": 0})
    if existing:
        token = existing["token"]
        await db.form_requests.update_one({"id": existing["id"]}, {"$set": {
            "recipient_email": email, "token_expires": expires, "sent_at": _now(),
            "sent_by": admin.get("email", ""), "form_title": form["title"]}})
        req_id = existing["id"]
    else:
        token = secrets.token_urlsafe(32)
        req_id = str(uuid.uuid4())
        await db.form_requests.insert_one({
            "id": req_id, "form_id": form_id, "form_title": form["title"], "student_id": student_id,
            "target": target, "recipient_email": email, "token": token, "token_expires": expires,
            "status": "pending", "sent_at": _now(), "sent_by": admin.get("email", ""),
            "completed_at": None, "answers": {}, "document_id": "", "pdf_url": "",
        })
    url = f"{_portal_public_url()}/formular/{token}"
    settings = await get_or_create_settings()
    business = settings.get("business_name") or "Fahrschule Safe Ride"
    who = f"{student.get('first_name', '')} {student.get('last_name', '')}".strip()
    if target == "guardian":
        greeting = f"Guten Tag {name or 'liebe Eltern'}"
        intro = f"für die Fahrausbildung von {who} bitten wir Sie, das Formular «{form['title']}» auszufüllen."
    else:
        greeting = f"Hallo {name}"
        intro = f"bitte fülle das Formular «{form['title']}» aus – das dauert nur wenige Minuten."
    body = f"{greeting},\n\n{intro}\n\nZum Formular:\n    {url}\n\nDer Link ist {TOKEN_DAYS} Tage gültig.\n\nVielen Dank und bis bald!\n{business}"
    sent, detail = await asyncio.to_thread(_send_mail, settings, to=email, subject=f"{form['title']} – bitte ausfüllen", body=body)
    await log_activity(student_id, "form.sent", f"Formular «{form['title']}» an {email} gesendet",
                       actor=admin.get("email"), meta={"form_id": form_id, "request_id": req_id, "emailed": sent})
    return {"ok": True, "id": req_id, "email": email, "target": target, "fill_url": url, "sent": sent, "detail": detail}


@router.get("/students/{student_id}/form-requests")
async def student_form_requests(student_id: str, admin=Depends(get_current_admin)):
    rows = await db.form_requests.find(
        {"student_id": student_id, "status": {"$ne": "cancelled"}},
        {"_id": 0, "answers": 0},
    ).sort("sent_at", -1).to_list(200)
    base = _portal_public_url()
    for r in rows:
        r["fill_url"] = f"{base}/formular/{r['token']}" if r["status"] == "pending" else ""
        r.pop("token", None)
    return rows


@router.get("/form-requests/{request_id}")
async def form_request_answers(request_id: str, admin=Depends(get_current_admin)):
    """Filled-in answers for display in the admin (signatures only as 'signed')."""
    req = await db.form_requests.find_one({"id": request_id, "status": "completed"}, {"_id": 0, "token": 0})
    if not req:
        raise HTTPException(404, "Keine Antworten gefunden")
    questions = (req.get("form_snapshot") or {}).get("questions")
    if not questions:
        form = await db.forms.find_one({"id": req["form_id"]}, {"_id": 0, "questions": 1}) or {}
        questions = form.get("questions", [])
    answers = req.get("answers") or {}
    items = []
    for q in questions:
        a = answers.get(q["id"])
        if q["type"] == "signature":
            a = bool(a)
        elif q["type"] == "multi":
            a = a if isinstance(a, list) else []
        else:
            a = a if isinstance(a, str) else ""
        items.append({"id": q["id"], "label": q["label"], "type": q["type"], "answer": a})
    return {k: req.get(k) for k in ("id", "form_id", "form_title", "completed_at", "target", "recipient_email", "pdf_url")} | {"items": items}


# --------------------------------------------------------------------------- public fill page

async def _load_request(token: str):
    req = await db.form_requests.find_one({"token": token, "status": {"$ne": "cancelled"}}, {"_id": 0})
    if not req:
        raise HTTPException(404, "Dieser Link ist ungültig oder wurde ersetzt.")
    form = await db.forms.find_one({"id": req["form_id"]}, {"_id": 0})
    student = await db.students.find_one({"id": req["student_id"]}, {"_id": 0})
    if not form or not student:
        raise HTTPException(404, "Formular nicht gefunden")
    if req["status"] == "pending":
        if form.get("archived") or not form.get("active", True):
            raise HTTPException(410, "Dieses Formular ist nicht mehr aktiv.")
        if req.get("token_expires") and req["token_expires"] < _now():
            raise HTTPException(410, "Dieser Link ist abgelaufen. Bitte fordere einen neuen an.")
    return req, form, student


@router.get("/forms-public/{token}")
async def get_public_form(token: str):
    req, form, student = await _load_request(token)
    settings = await get_or_create_settings()
    return {
        "form": {"title": form["title"], "description": form.get("description", ""), "questions": form.get("questions", [])},
        "completed": req["status"] == "completed", "completed_at": req.get("completed_at"),
        "target": req["target"], "student_first_name": student.get("first_name", ""),
        "student_name": f"{student.get('first_name', '')} {student.get('last_name', '')}".strip(),
        "business_name": settings.get("business_name") or "Fahrschule Safe Ride",
        "logo_url": settings.get("logo_url") or "",
    }


def _validate(questions: List[dict], answers: Dict) -> Dict:
    clean: Dict = {}
    missing: List[str] = []
    for q in questions:
        qid, t, val = q["id"], q["type"], answers.get(q["id"])
        if t == "multi":
            vals = [v for v in (val if isinstance(val, list) else []) if v in q.get("options", [])]
            clean[qid] = vals
            empty = not vals
        elif t == "choice":
            v = val if isinstance(val, str) and val in q.get("options", []) else ""
            clean[qid] = v
            empty = not v
        elif t == "signature":
            v = val if isinstance(val, str) and val.startswith("data:image/png;base64,") else ""
            if len(v) > MAX_SIGNATURE_CHARS:
                raise HTTPException(413, "Unterschrift ist zu gross")
            clean[qid] = v
            empty = not v
        else:
            v = (val if isinstance(val, str) else "").strip()[: MAX_LEN.get(t, 1000)]
            clean[qid] = v
            empty = not v
        if q.get("required") and empty:
            missing.append(q["label"])
    if missing:
        raise HTTPException(422, "Bitte noch ausfüllen: " + ", ".join(missing[:5]))
    return clean


@router.post("/forms-public/{token}")
async def submit_public_form(token: str, payload: SubmitIn, background: BackgroundTasks):
    req, form, student = await _load_request(token)
    if req["status"] == "completed":
        raise HTTPException(409, "Dieses Formular wurde bereits abgeschickt.")
    questions = form.get("questions", [])
    answers = _validate(questions, payload.answers)
    claimed = await db.form_requests.update_one({"id": req["id"], "status": "pending"}, {"$set": {"status": "submitting"}})
    if not claimed.modified_count:
        raise HTTPException(409, "Dieses Formular wurde bereits abgeschickt.")
    try:
        return await _complete(req, form, student, questions, answers, background)
    except Exception:
        await db.form_requests.update_one({"id": req["id"], "status": "submitting"}, {"$set": {"status": "pending"}})
        raise


async def _complete(req: dict, form: dict, student: dict, questions: List[dict], answers: Dict, background: BackgroundTasks):
    settings = await get_or_create_settings()
    now = datetime.now(timezone.utc)
    completed_label = now.astimezone(ZoneInfo("Europe/Zurich")).strftime("%d.%m.%Y, %H:%M Uhr")
    filled_by = ("Erziehungsberechtigte:r" if req["target"] == "guardian" else "Schüler:in") + f" ({req['recipient_email']})"
    snapshot = {"title": form["title"], "description": form.get("description", ""), "questions": questions}
    pdf = await asyncio.to_thread(build_form_pdf, settings=settings, form=snapshot, answers=answers,
                                  student=student, filled_by=filled_by, completed_label=completed_label)
    sid = student["id"]
    path = f"{APP_NAME}/students/{sid}/{uuid.uuid4()}.pdf"
    stored = (await asyncio.to_thread(put_object, path, pdf, "application/pdf")).get("path", path)
    doc = StudentDocument(
        student_id=sid, label=f"Formular: {form['title']}", original_filename=f"{form['title']}.pdf",
        storage_path=stored, url=f"/api/files/{stored}", content_type="application/pdf", size=len(pdf),
        kind="pdf", category="form", note=f"Online ausgefüllt am {completed_label}", uploaded_by="Formular (online)",
    )
    await db.student_documents.insert_one(doc.model_dump())

    # Signatures live in the PDF; keep only a marker in the DB.
    stored_answers = {k: ("[Unterschrift]" if v and next((q for q in questions if q["id"] == k), {}).get("type") == "signature" else v)
                      for k, v in answers.items()}
    await db.form_requests.update_one({"id": req["id"]}, {"$set": {
        "status": "completed", "completed_at": now.isoformat(), "answers": stored_answers,
        "form_snapshot": {k: v for k, v in snapshot.items() if k != "description"},
        "document_id": doc.id, "pdf_url": doc.url,
    }})
    await log_activity(sid, "form.completed", f"Formular «{form['title']}» ausgefüllt", actor=req["recipient_email"],
                       meta={"form_id": form["id"], "request_id": req["id"], "document_id": doc.id})
    name = f"{student.get('first_name', '')} {student.get('last_name', '')}".strip()
    background.add_task(
        send_admin_notification,
        subject=f"Formular ausgefüllt – {form['title']} · {name}",
        title="Ein Formular wurde ausgefüllt",
        rows=[("Formular", form["title"]), ("Schüler:in", name), ("Ausgefüllt von", filled_by), ("Eingang", completed_label)],
        admin_tab="students", reply_to=req["recipient_email"],
    )
    return {"ok": True, "completed_at": now.isoformat()}


# --------------------------------------------------------------------------- portal

@router.get("/portal/forms")
async def portal_forms(student=Depends(get_current_student)):
    rows = await db.form_requests.find(
        {"student_id": student["id"], "target": "student", "status": "pending", "token_expires": {"$gte": _now()}},
        {"_id": 0, "form_id": 1, "form_title": 1, "sent_at": 1, "token": 1},
    ).sort("sent_at", -1).to_list(50)
    active = {f["id"] for f in await db.forms.find(
        {"id": {"$in": [r["form_id"] for r in rows]}, "archived": {"$ne": True}, "active": True}, {"_id": 0, "id": 1}).to_list(50)}
    return [{"title": r["form_title"], "sent_at": r["sent_at"], "path": f"/formular/{r['token']}"}
            for r in rows if r["form_id"] in active]
