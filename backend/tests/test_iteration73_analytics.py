# Iteration 73: cookie-free visitor analytics (track hit/ping, classification, geo, conversions, admin summary/live)
import hashlib
import os
import time
import uuid
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
MONGO_URL = os.environ.get("MONGO_URL")
DB_NAME = os.environ.get("DB_NAME")

RUN = uuid.uuid4().hex[:8]
IPHONE_UA = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 "
             "(KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1")
CHROME_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
             "Chrome/120.0.0.0 Safari/537.36")
IPAD_UA = ("Mozilla/5.0 (iPad; CPU OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) "
           "Version/17.2 Mobile/15E148 Safari/604.1")
INSTA_UA = IPHONE_UA + " Instagram 312.0.0.0"
TODAY = datetime.now(ZoneInfo("Europe/Zurich")).date().isoformat()

db = MongoClient(MONGO_URL)[DB_NAME]
CREATED_VISITORS = []
CREATED_CONV_SESSIONS = []


def _ua(base, tag):
    return f"{base} T{RUN}{tag}"


def vid(ip, ua):
    salt = db.analytics_salts.find_one({"day": TODAY})["salt"]
    return hashlib.sha256(f"{salt}|{ip}|{ua}".encode()).hexdigest()[:24]


def hit(ip, ua, **body):
    body.setdefault("path", "/")
    r = requests.post(f"{BASE_URL}/api/track/hit", json=body,
                      headers={"User-Agent": ua, "X-Forwarded-For": ip}, timeout=15)
    return r


def session_for(ip, ua):
    v = vid(ip, ua)
    if v not in CREATED_VISITORS:
        CREATED_VISITORS.append(v)
    return list(db.analytics_sessions.find({"visitor": v}, {"_id": 0}).sort("started", -1))


@pytest.fixture(scope="session")
def admin_headers():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"email": "admin@saferide.ch", "password": "SafeRide2026!"}, timeout=15)
    if r.status_code != 200:
        pytest.skip("admin login failed")
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture(scope="session", autouse=True)
def cleanup():
    yield
    for v in CREATED_VISITORS:
        sids = [s["id"] for s in db.analytics_sessions.find({"visitor": v}, {"id": 1})]
        db.analytics_hits.delete_many({"visitor": v})
        db.analytics_sessions.delete_many({"visitor": v})
        if sids:
            db.analytics_conversions.delete_many({"session": {"$in": sids}})


# ---------------- tracking: bots & basic hits
class TestTrackHit:
    def test_hit_returns_204_and_creates_session(self):
        ip, ua = "85.0.0.1", _ua(IPHONE_UA, "a")
        r = hit(ip, ua, path="/", title="Home", w=390, tp=5, landing=True,
                utm_source="google", utm_medium="cpc", utm_campaign="TEST_Winter")
        assert r.status_code == 204
        s = session_for(ip, ua)
        assert len(s) == 1
        s = s[0]
        assert s["source"] == "Google Ads" and s["channel"] == "Bezahlte Werbung"
        assert s["campaign"] == "TEST_Winter"
        assert s["device"] == "Handy" and s["os"] == "iOS" and s["browser"] == "Safari"
        assert s.get("region") == "Zürich" and s.get("canton") == "ZH", s
        assert s["pageviews"] == 1 and s["entry_path"] == "/"

    def test_second_hit_continues_session(self):
        ip, ua = "85.0.0.1", _ua(IPHONE_UA, "b")
        hit(ip, ua, path="/", landing=True)
        r = hit(ip, ua, path="/#pricing", title="Preise")
        assert r.status_code == 204
        s = session_for(ip, ua)
        assert len(s) == 1
        assert s[0]["pageviews"] == 2 and s[0]["current_path"] == "/#pricing"
        assert db.analytics_hits.count_documents({"visitor": vid(ip, ua)}) == 2

    def test_bot_uas_ignored(self):
        for ua in ["", "curl/8.0", "python-requests/2.31", "Googlebot/2.1",
                   "Mozilla/5.0 HeadlessChrome/120.0"]:
            ip = "193.5.0.1"
            r = requests.post(f"{BASE_URL}/api/track/hit", json={"path": f"/TEST_bot_{RUN}"},
                              headers={"User-Agent": ua, "X-Forwarded-For": ip}, timeout=15)
            assert r.status_code == 204
        assert db.analytics_hits.count_documents({"path": f"/TEST_bot_{RUN}"}) == 0

    def test_path_without_slash_ignored(self):
        ip, ua = "85.0.0.1", _ua(IPHONE_UA, "noslash")
        r = hit(ip, ua, path="TEST_noslash")
        assert r.status_code == 204
        assert session_for(ip, ua) == []

    def test_validation_missing_path(self):
        r = requests.post(f"{BASE_URL}/api/track/hit", json={},
                          headers={"User-Agent": IPHONE_UA}, timeout=15)
        assert r.status_code == 422


# ---------------- classification & geo
class TestClassification:
    @pytest.mark.parametrize("tag,ua,ip,body,src,chan", [
        ("gclid", CHROME_UA, "193.5.0.1", {"gclid": True}, "Google Ads", "Bezahlte Werbung"),
        ("goog", CHROME_UA, "193.5.0.1", {"ref": "https://www.google.ch/"}, "Google", "Suchmaschine"),
        ("igref", CHROME_UA, "193.5.0.1", {"ref": "https://l.instagram.com/"}, "Instagram", "Soziale Medien"),
        ("igua", INSTA_UA, "193.5.0.1", {}, "Instagram", "Soziale Medien"),
        ("gbp", CHROME_UA, "193.5.0.1", {"utm_source": "google-business"}, "Google Unternehmensprofil", "Suchmaschine"),
        ("ref", CHROME_UA, "193.5.0.1", {"ref": "https://www.local.ch/x"}, "local.ch", "Andere Website"),
        ("direct", CHROME_UA, "193.5.0.1", {}, "Direkt", "Direkt"),
    ])
    def test_sources(self, tag, ua, ip, body, src, chan):
        ua = _ua(ua, tag)
        assert hit(ip, ua, path="/", landing=True, **body).status_code == 204
        s = session_for(ip, ua)[0]
        assert (s["source"], s["channel"]) == (src, chan)
        if src == "Google Ads":
            assert s["campaign"] == "(ohne Kampagnen-Name)"

    def test_devices_and_geo(self):
        ua = _ua(IPAD_UA, "ipad")
        hit("178.197.200.1", ua, path="/", w=820, tp=5)
        s = session_for("178.197.200.1", ua)[0]
        assert s["device"] == "Tablet"
        print("Glarus geo:", s.get("region"), s.get("canton"), s.get("city"))
        assert s.get("canton") == "GL"
        mac_ua = _ua("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15", "mac")
        hit("193.5.0.1", mac_ua, path="/", w=1024, tp=5)
        s = session_for("193.5.0.1", mac_ua)[0]
        assert s["device"] == "Tablet" and s["os"] == "iOS"
        assert s.get("canton") == "BE", s
        cua = _ua(CHROME_UA, "pc")
        hit("193.5.0.1", cua, path="/", w=1920, tp=0)
        s = session_for("193.5.0.1", cua)[0]
        assert s["device"] == "Computer" and s["browser"] == "Chrome" and s["os"] == "Windows"


# ---------------- ping
class TestPing:
    def test_ping_updates_session(self):
        ip, ua = "85.0.0.1", _ua(CHROME_UA, "ping")
        hit(ip, ua, path="/")
        before = session_for(ip, ua)[0]["last_seen"]
        time.sleep(1)
        r = requests.post(f"{BASE_URL}/api/track/ping", json={"path": "/vku"},
                          headers={"User-Agent": ua, "X-Forwarded-For": ip}, timeout=15)
        assert r.status_code == 204
        s = session_for(ip, ua)[0]
        assert s["current_path"] == "/vku" and s["last_seen"] > before
        assert s["pageviews"] == 1


# ---------------- conversions
class TestConversions:
    def _conv(self, ip, ua, kind):
        sid = session_for(ip, ua)[0]["id"]
        for _ in range(10):
            c = list(db.analytics_conversions.find({"session": sid, "kind": kind}))
            if c:
                return c, sid
            time.sleep(0.5)
        return [], sid

    def test_contact_conversion(self, admin_headers):
        ip, ua = "85.0.0.1", _ua(IPHONE_UA, "contact")
        hit(ip, ua, path="/", landing=True, ref="https://www.instagram.com/")
        r = requests.post(f"{BASE_URL}/api/contact", json={
            "first_name": "TEST_stats", "last_name": "Pytest", "email": "test_stats@example.ch",
            "phone": "078 000 00 00", "message": "TEST analytics"},
            headers={"User-Agent": ua, "X-Forwarded-For": ip}, timeout=15)
        assert r.status_code == 200, r.text
        assert r.json()["first_name"] == "TEST_stats"
        c, sid = self._conv(ip, ua, "contact")
        requests.delete(f"{BASE_URL}/api/contact/submissions/{r.json()['id']}", headers=admin_headers)
        assert len(c) == 1 and c[0]["source"] == "Instagram"

    def test_vku_conversion(self, admin_headers):
        ip, ua = "85.0.0.1", _ua(IPHONE_UA, "vku")
        hit(ip, ua, path="/vku", landing=True, gclid=True, utm_campaign="TEST_VKU")
        r = requests.post(f"{BASE_URL}/api/vku/registrations", json={
            "first_name": "TEST_stats", "last_name": "Pytest", "email": "test_stats@example.ch",
            "phone": "078 000 00 00", "birth_date": "2005-01-01", "course_slot": "TEST slot"},
            headers={"User-Agent": ua, "X-Forwarded-For": ip}, timeout=15)
        assert r.status_code == 200, r.text
        c, sid = self._conv(ip, ua, "vku")
        requests.delete(f"{BASE_URL}/api/vku/registrations/{r.json()['id']}", headers=admin_headers)
        assert len(c) == 1 and c[0]["source"] == "Google Ads" and c[0]["campaign"] == "TEST_VKU"

    def test_booking_conversion(self, admin_headers):
        ip, ua = "85.0.0.1", _ua(CHROME_UA, "booking")
        hit(ip, ua, path="/buchung", landing=True, ref="https://www.google.com/")
        veh = requests.get(f"{BASE_URL}/api/booking/public/vehicles").json()[0]["id"]
        pu = requests.get(f"{BASE_URL}/api/booking/public/pickup-locations").json()[0]["id"]
        d = datetime.now() + timedelta(days=9)
        while d.weekday() >= 5:
            d += timedelta(days=1)
        r = requests.post(f"{BASE_URL}/api/booking/public/request", json={
            "first_name": "TEST_stats", "last_name": "Pytest", "email": "test_stats@example.ch",
            "phone": "078 000 00 00", "date": d.strftime("%Y-%m-%d"), "time": "13:15",
            "duration_min": 45, "vehicle_id": veh, "pickup_id": pu, "notes": "TEST analytics"},
            headers={"User-Agent": ua, "X-Forwarded-For": ip}, timeout=15)
        assert r.status_code == 200, r.text
        c, sid = self._conv(ip, ua, "booking")
        requests.delete(f"{BASE_URL}/api/bookings/{r.json()['id']}", headers=admin_headers)
        assert len(c) == 1 and c[0]["source"] == "Google"


# ---------------- admin summary / live
class TestAdminSummary:
    def test_requires_auth(self):
        assert requests.get(f"{BASE_URL}/api/analytics/summary", timeout=15).status_code in (401, 403)
        assert requests.get(f"{BASE_URL}/api/analytics/live", timeout=15).status_code in (401, 403)

    def test_summary_structure_30d(self, admin_headers):
        ua = _ua(IPHONE_UA, "sum")
        hit("85.0.0.1", ua, path="/", landing=True, utm_source="google", utm_medium="cpc", utm_campaign="TEST_Winter")
        session_for("85.0.0.1", ua)
        s = (datetime.now(ZoneInfo("Europe/Zurich")).date() - timedelta(days=29)).isoformat()
        r = requests.get(f"{BASE_URL}/api/analytics/summary", params={"start": s, "end": TODAY},
                         headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["hourly"] is False and len(d["series"]) == 30 and d["series"][-1]["key"] == TODAY
        for k in ("visitors", "visits", "pageviews", "bounce_rate", "avg_duration_s", "conversions", "conversion_rate"):
            assert k in d["totals"] and k in d["previous"]
        assert set(d["conversions_by_kind"]) == {"booking", "contact", "vku"}
        for k in ("sources", "channels", "campaigns", "pages", "entries", "regions", "cities",
                  "countries", "devices", "browsers", "os"):
            assert isinstance(d[k], list), k
        names = [x["name"] for x in d["sources"]]
        assert "Google Ads" in names and "Direkt" in names
        assert any(x["name"] == "TEST_Winter" and x["source"] == "Google Ads" for x in d["campaigns"])
        assert any(x["name"] == "Zürich" and x["canton"] == "ZH" for x in d["regions"])
        assert {"name", "views", "visitors", "title"} <= set(d["pages"][0])
        assert d["totals"]["visits"] >= 10

    def test_summary_hourly_today(self, admin_headers):
        r = requests.get(f"{BASE_URL}/api/analytics/summary", params={"start": TODAY, "end": TODAY},
                         headers=admin_headers, timeout=20)
        d = r.json()
        assert r.status_code == 200 and d["hourly"] is True
        assert [x["key"] for x in d["series"]] == [f"{h:02d}" for h in range(24)]
        assert sum(x["pageviews"] for x in d["series"]) >= 1

    def test_invalid_dates(self, admin_headers):
        r = requests.get(f"{BASE_URL}/api/analytics/summary", params={"start": "garbage"}, headers=admin_headers)
        assert r.status_code == 400
        r = requests.get(f"{BASE_URL}/api/analytics/summary", params={"start": "2023-01-01", "end": "2025-01-01"},
                         headers=admin_headers)
        assert r.status_code == 400

    def test_live(self, admin_headers):
        ip, ua = "85.0.0.1", _ua(IPHONE_UA, "live")
        hit(ip, ua, path="/ablauf", landing=True)
        session_for(ip, ua)  # register for cleanup
        r = requests.get(f"{BASE_URL}/api/analytics/live", headers=admin_headers, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert d["count"] == len(d["visitors"]) and d["count"] >= 1
        row = next((v for v in d["visitors"] if v["current_path"] == "/ablauf"), None)
        assert row and row["device"] == "Handy" and row["canton"] == "ZH"
        assert "_id" not in row and row["started"]
