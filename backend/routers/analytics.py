"""Cookie-free visitor statistics.

Public (called by the website):
  POST /api/track/hit    page view
  POST /api/track/ping   heartbeat while the tab is visible (live view + visit duration)
Admin:
  GET  /api/analytics/summary?start=YYYY-MM-DD&end=YYYY-MM-DD
  GET  /api/analytics/live

Privacy: no cookies, no IP stored. A visitor is sha256(daily salt + IP + browser);
the salt is rotated daily and deleted after 2 days, so visitors can't be tracked across days.
"""
from __future__ import annotations

import asyncio
import hashlib
import secrets
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Dict, Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field

from core.db import db
from core.geoip import lookup as geo_lookup
from core.security import get_current_admin
from core.visit_classify import browser_of, classify_source, device_of, is_bot, os_of, ref_host

router = APIRouter(tags=["analytics"])

TZ = ZoneInfo("Europe/Zurich")
SESSION_GAP = timedelta(minutes=30)
LIVE_WINDOW = timedelta(seconds=150)
RETENTION_SECONDS = 400 * 86400
_salts: Dict[str, str] = {}
_indexes_ready = False


def _today() -> str:
    return datetime.now(TZ).date().isoformat()


async def _ensure_indexes() -> None:
    global _indexes_ready
    if _indexes_ready:
        return
    await db.analytics_hits.create_index("day")
    await db.analytics_hits.create_index("ts", expireAfterSeconds=RETENTION_SECONDS)
    await db.analytics_sessions.create_index([("visitor", 1), ("last_seen", -1)])
    await db.analytics_sessions.create_index("day")
    await db.analytics_sessions.create_index("last_seen", expireAfterSeconds=RETENTION_SECONDS)
    await db.analytics_conversions.create_index("day")
    _indexes_ready = True


async def _salt(day: str) -> str:
    if day in _salts:
        return _salts[day]
    doc = await db.analytics_salts.find_one({"day": day})
    if not doc:
        doc = {"day": day, "salt": secrets.token_hex(16)}
        await db.analytics_salts.update_one({"day": day}, {"$setOnInsert": doc}, upsert=True)
        doc = await db.analytics_salts.find_one({"day": day})
        cutoff = (date.fromisoformat(day) - timedelta(days=1)).isoformat()
        await db.analytics_salts.delete_many({"day": {"$lt": cutoff}})
        for k in [k for k in _salts if k < cutoff]:
            _salts.pop(k, None)
    _salts[day] = doc["salt"]
    return doc["salt"]


def client_ip(request: Request) -> str:
    h = request.headers
    if h.get("cf-connecting-ip"):
        return h["cf-connecting-ip"].strip()
    if h.get("x-forwarded-for"):
        return h["x-forwarded-for"].split(",")[0].strip()
    if h.get("x-real-ip"):
        return h["x-real-ip"].strip()
    return request.client.host if request.client else ""


async def visitor_id(ip: str, ua: str, day: Optional[str] = None) -> str:
    salt = await _salt(day or _today())
    return hashlib.sha256(f"{salt}|{ip}|{ua}".encode()).hexdigest()[:24]


class HitIn(BaseModel):
    path: str = Field(..., max_length=300)
    title: str = Field("", max_length=200)
    ref: str = Field("", max_length=500)
    utm_source: str = Field("", max_length=100)
    utm_medium: str = Field("", max_length=100)
    utm_campaign: str = Field("", max_length=150)
    utm_term: str = Field("", max_length=150)
    gclid: bool = False
    fbclid: bool = False
    w: int = 0
    tp: int = 0
    landing: bool = False


class PingIn(BaseModel):
    path: str = Field("", max_length=300)


@router.post("/track/hit", status_code=204)
async def track_hit(payload: HitIn, request: Request):
    ua = request.headers.get("user-agent", "")[:400]
    if is_bot(ua) or not payload.path.startswith("/"):
        return Response(status_code=204)
    await _ensure_indexes()
    now = datetime.now(timezone.utc)
    day = _today()
    ip = client_ip(request)
    vid = await visitor_id(ip, ua, day)
    sess = await db.analytics_sessions.find_one(
        {"visitor": vid, "last_seen": {"$gte": now - SESSION_GAP}}, sort=[("last_seen", -1)]
    )
    if sess:
        await db.analytics_sessions.update_one(
            {"id": sess["id"]},
            {"$set": {"last_seen": now, "current_path": payload.path}, "$inc": {"pageviews": 1}},
        )
        sid = sess["id"]
    else:
        source, channel = classify_source(
            ref=payload.ref, utm_source=payload.utm_source, utm_medium=payload.utm_medium,
            gclid=payload.gclid, fbclid=payload.fbclid, ua=ua,
        )
        campaign = payload.utm_campaign.strip()
        if source == "Google Ads" and not campaign:
            campaign = "(ohne Kampagnen-Name)"
        geo = geo_lookup(ip)
        sid = str(uuid.uuid4())
        await db.analytics_sessions.insert_one({
            "id": sid, "visitor": vid, "day": day, "started": now, "last_seen": now,
            "entry_path": payload.path, "entry_title": payload.title.strip(),
            "current_path": payload.path, "pageviews": 1,
            "source": source, "channel": channel, "campaign": campaign[:150],
            "term": payload.utm_term.strip()[:150], "referrer": ref_host(payload.ref),
            "device": device_of(ua, payload.w, payload.tp), "browser": browser_of(ua),
            "os": os_of(ua, payload.tp), **geo,
        })
    await db.analytics_hits.insert_one({
        "ts": now, "day": day, "session": sid, "visitor": vid,
        "path": payload.path, "title": payload.title.strip(),
    })
    return Response(status_code=204)


@router.post("/track/ping", status_code=204)
async def track_ping(payload: PingIn, request: Request):
    ua = request.headers.get("user-agent", "")[:400]
    if is_bot(ua):
        return Response(status_code=204)
    now = datetime.now(timezone.utc)
    vid = await visitor_id(client_ip(request), ua)
    upd = {"last_seen": now}
    if payload.path.startswith("/"):
        upd["current_path"] = payload.path
    await db.analytics_sessions.update_one(
        {"visitor": vid, "last_seen": {"$gte": now - SESSION_GAP}}, {"$set": upd}
    )
    return Response(status_code=204)


async def record_conversion(ip: str, ua: str, kind: str) -> None:
    """Attribute a booking/contact/VKU submission to the visitor's latest visit (if any)."""
    try:
        now = datetime.now(timezone.utc)
        vid = await visitor_id(ip, ua)
        sess = await db.analytics_sessions.find_one(
            {"visitor": vid, "last_seen": {"$gte": now - timedelta(hours=6)}}, sort=[("last_seen", -1)]
        ) or {}
        await db.analytics_conversions.insert_one({
            "id": str(uuid.uuid4()), "ts": now, "day": _today(), "kind": kind,
            "session": sess.get("id", ""), "source": sess.get("source", "Unbekannt"),
            "channel": sess.get("channel", ""), "campaign": sess.get("campaign", ""),
            "device": sess.get("device", ""), "region": sess.get("region", ""), "city": sess.get("city", ""),
        })
    except Exception:  # noqa: BLE001 – statistics must never break a submission
        pass


# --------------------------------------------------------------------------- admin

def _range(start: Optional[str], end: Optional[str]):
    try:
        e = date.fromisoformat(end) if end else datetime.now(TZ).date()
        s = date.fromisoformat(start) if start else e - timedelta(days=29)
    except ValueError:
        raise HTTPException(400, "Ungültiges Datum")
    if s > e:
        s, e = e, s
    if (e - s).days > 400:
        raise HTTPException(400, "Zeitraum max. 400 Tage")
    return s, e


async def _group(coll, match, key, extra=None, limit=15, sort_field="visits"):
    group = {"_id": f"${key}", "visits": {"$sum": 1}, "visitors": {"$addToSet": "$visitor"}}
    if extra:
        group.update(extra)
    rows = await db[coll].aggregate([
        {"$match": match}, {"$group": group},
        {"$addFields": {"visitors": {"$size": "$visitors"}}},
        {"$sort": {sort_field: -1}}, {"$limit": limit},
    ]).to_list(limit)
    return rows


async def _totals(s: date, e: date) -> dict:
    match = {"day": {"$gte": s.isoformat(), "$lte": e.isoformat()}}
    agg = await db.analytics_sessions.aggregate([
        {"$match": match},
        {"$group": {
            "_id": None, "visits": {"$sum": 1}, "visitors": {"$addToSet": "$visitor"},
            "pageviews": {"$sum": "$pageviews"},
            "bounces": {"$sum": {"$cond": [{"$lte": ["$pageviews", 1]}, 1, 0]}},
            "duration": {"$avg": {"$divide": [{"$subtract": ["$last_seen", "$started"]}, 1000]}},
        }},
    ]).to_list(1)
    t = agg[0] if agg else {}
    visits = t.get("visits", 0)
    conversions = await db.analytics_conversions.count_documents(match)
    return {
        "visitors": len(t.get("visitors", [])), "visits": visits, "pageviews": t.get("pageviews", 0),
        "bounce_rate": round(100 * t.get("bounces", 0) / visits, 1) if visits else 0,
        "avg_duration_s": round(t.get("duration") or 0), "conversions": conversions,
        "conversion_rate": round(100 * conversions / visits, 1) if visits else 0,
    }


@router.get("/analytics/summary")
async def analytics_summary(
    start: Optional[str] = Query(None), end: Optional[str] = Query(None), admin=Depends(get_current_admin)
):
    await _ensure_indexes()
    s, e = _range(start, end)
    span = (e - s).days + 1
    ps, pe = s - timedelta(days=span), s - timedelta(days=1)
    match = {"day": {"$gte": s.isoformat(), "$lte": e.isoformat()}}

    hourly = span == 1
    if hourly:
        bucket = {"$dateToString": {"format": "%H", "date": "$ts", "timezone": "Europe/Zurich"}}
    else:
        bucket = "$day"
    series_hits = await db.analytics_hits.aggregate([
        {"$match": match},
        {"$group": {"_id": bucket, "pageviews": {"$sum": 1}, "visitors": {"$addToSet": "$visitor"}}},
        {"$addFields": {"visitors": {"$size": "$visitors"}}},
    ]).to_list(500)
    by_bucket = {r["_id"]: r for r in series_hits}
    keys = [f"{h:02d}" for h in range(24)] if hourly else [(s + timedelta(days=i)).isoformat() for i in range(span)]
    series = [{"key": k, "visitors": by_bucket.get(k, {}).get("visitors", 0),
               "pageviews": by_bucket.get(k, {}).get("pageviews", 0)} for k in keys]

    conv_by_source = {r["_id"]: r["n"] for r in await db.analytics_conversions.aggregate([
        {"$match": match}, {"$group": {"_id": "$source", "n": {"$sum": 1}}}]).to_list(100)}
    conv_by_campaign = {r["_id"]: r["n"] for r in await db.analytics_conversions.aggregate([
        {"$match": {**match, "campaign": {"$ne": ""}}}, {"$group": {"_id": "$campaign", "n": {"$sum": 1}}}]).to_list(100)}
    conv_by_kind = {r["_id"]: r["n"] for r in await db.analytics_conversions.aggregate([
        {"$match": match}, {"$group": {"_id": "$kind", "n": {"$sum": 1}}}]).to_list(10)}

    sources = await _group("analytics_sessions", match, "source", {"channel": {"$first": "$channel"}}, limit=25)
    for r in sources:
        r["conversions"] = conv_by_source.get(r["_id"], 0)
    unknown_conv = conv_by_source.get("Unbekannt", 0)
    if unknown_conv and not any(r["_id"] == "Unbekannt" for r in sources):
        sources.append({"_id": "Unbekannt", "channel": "", "visits": 0, "visitors": 0, "conversions": unknown_conv})
    channels = await _group("analytics_sessions", match, "channel", limit=10)
    campaigns = await _group(
        "analytics_sessions", {**match, "campaign": {"$ne": ""}}, "campaign",
        {"source": {"$first": "$source"}, "pageviews": {"$sum": "$pageviews"}}, limit=25,
    )
    for r in campaigns:
        r["conversions"] = conv_by_campaign.get(r["_id"], 0)
    pages = await db.analytics_hits.aggregate([
        {"$match": match},
        {"$group": {"_id": "$path", "views": {"$sum": 1}, "visitors": {"$addToSet": "$visitor"},
                    "title": {"$last": "$title"}}},
        {"$addFields": {"visitors": {"$size": "$visitors"}}}, {"$sort": {"views": -1}}, {"$limit": 20},
    ]).to_list(20)
    entries = await _group("analytics_sessions", match, "entry_path", {"title": {"$first": "$entry_title"}}, limit=10)
    regions = await _group("analytics_sessions", {**match, "region": {"$ne": ""}}, "region",
                           {"canton": {"$first": "$canton"}, "country": {"$first": "$country"}}, limit=15)
    cities = await _group("analytics_sessions", {**match, "city": {"$ne": ""}}, "city",
                          {"canton": {"$first": "$canton"}, "country": {"$first": "$country"}}, limit=15)
    countries = await _group("analytics_sessions", {**match, "country_name": {"$ne": ""}}, "country_name", limit=10)
    devices = await _group("analytics_sessions", match, "device", limit=5)
    browsers = await _group("analytics_sessions", match, "browser", limit=8)
    oses = await _group("analytics_sessions", match, "os", limit=8)

    cur, prev = await asyncio.gather(_totals(s, e), _totals(ps, pe))

    def clean(rows):
        return [{("name" if k == "_id" else k): (v if v is not None else "") for k, v in r.items()} for r in rows]

    return {
        "start": s.isoformat(), "end": e.isoformat(), "hourly": hourly,
        "totals": cur, "previous": prev, "series": series,
        "conversions_by_kind": {k: conv_by_kind.get(k, 0) for k in ("booking", "contact", "vku")},
        "sources": clean(sources), "channels": clean(channels), "campaigns": clean(campaigns),
        "pages": clean(pages), "entries": clean(entries), "regions": clean(regions),
        "cities": clean(cities), "countries": clean(countries), "devices": clean(devices),
        "browsers": clean(browsers), "os": clean(oses),
    }


@router.get("/analytics/live")
async def analytics_live(admin=Depends(get_current_admin)):
    now = datetime.now(timezone.utc)
    rows = await db.analytics_sessions.find(
        {"last_seen": {"$gte": now - LIVE_WINDOW}},
        {"_id": 0, "current_path": 1, "source": 1, "city": 1, "canton": 1, "country": 1,
         "device": 1, "started": 1, "pageviews": 1},
    ).sort("last_seen", -1).to_list(50)
    for r in rows:
        r["started"] = r["started"].replace(tzinfo=timezone.utc).isoformat() if r.get("started") else ""
    return {"count": len(rows), "visitors": rows}
