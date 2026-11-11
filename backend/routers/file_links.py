"""Direct (cross-origin) file links for the installed iPhone home-screen app.

Same-origin links inside an iOS standalone web app open in the app window
without a way back. Time-limited S3 links live on another origin, so iOS
opens them in a separate Safari window with a "Fertig" button.

  POST /api/file-links/presign  {paths: [...]}  → {links: {path: url}}
  POST /api/file-links/temp     multipart file   → {url}   (generated PDFs)
"""
from __future__ import annotations

import asyncio
import logging
import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from core.security import get_current_admin
from core.storage import APP_NAME, delete_object, list_objects, presign_get, put_object

log = logging.getLogger(__name__)
router = APIRouter(prefix="/file-links", tags=["file-links"])

TEMP_PREFIX = f"{APP_NAME}/tmp-links/"
TEMP_TYPES = {"application/pdf", "image/jpeg", "image/png", "image/webp"}
TEMP_MAX_BYTES = 25 * 1024 * 1024


class PresignIn(BaseModel):
    paths: List[str] = Field(default_factory=list, max_length=200)


@router.post("/presign")
async def presign(payload: PresignIn, admin=Depends(get_current_admin)):
    paths = list(dict.fromkeys(
        p.strip().lstrip("/") for p in payload.paths
        if p and ".." not in p and p.strip().lstrip("/").startswith(f"{APP_NAME}/")
    ))
    urls = await asyncio.gather(*(asyncio.to_thread(presign_get, p) for p in paths))
    return {"links": {p: u for p, u in zip(paths, urls) if u}}


def _cleanup_old_temp() -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
    for obj in list_objects(TEMP_PREFIX):
        try:
            if obj["last_modified"] and datetime.fromisoformat(obj["last_modified"]) < cutoff:
                delete_object(obj["key"])
        except Exception as e:  # noqa: BLE001
            log.warning("temp link cleanup failed for %s: %s", obj.get("key"), e)


@router.post("/temp")
async def temp_link(file: UploadFile = File(...), admin=Depends(get_current_admin)):
    ctype = file.content_type or ""
    if ctype not in TEMP_TYPES:
        raise HTTPException(400, "Nur PDF oder Bilder erlaubt")
    data = await file.read()
    if len(data) > TEMP_MAX_BYTES:
        raise HTTPException(413, "Datei zu gross (max. 25 MB)")
    name = re.sub(r"[^\w.\-äöüÄÖÜ ]+", "_", file.filename or "datei.pdf").strip() or "datei.pdf"
    path = f"{TEMP_PREFIX}{uuid.uuid4()}/{name}"
    await asyncio.to_thread(put_object, path, data, ctype)
    url = await asyncio.to_thread(presign_get, path, name, 2 * 3600)
    if not url:
        raise HTTPException(502, "Link konnte nicht erstellt werden")
    asyncio.get_running_loop().run_in_executor(None, _cleanup_old_temp)
    return {"url": url}
