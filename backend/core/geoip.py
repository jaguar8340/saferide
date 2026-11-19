"""Offline IP → Ort lookup (DB-IP Lite, CC BY 4.0). Downloaded in the background on first use.

Never stores or returns the IP itself – only country / canton / city.
"""
from __future__ import annotations

import gzip
import logging
import shutil
import threading
import time
import unicodedata
import urllib.request
from datetime import date
from pathlib import Path
from typing import Dict, Optional

import maxminddb

log = logging.getLogger("geoip")

GEO_DIR = Path(__file__).resolve().parent.parent / "data" / "geo"
DB_PATH = GEO_DIR / "city.mmdb"
MAX_AGE_DAYS = 40

_reader = None
_lock = threading.Lock()
_downloading = False

CANTONS = {
    "zurich": ("Zürich", "ZH"), "bern": ("Bern", "BE"), "berne": ("Bern", "BE"),
    "lucerne": ("Luzern", "LU"), "luzern": ("Luzern", "LU"), "uri": ("Uri", "UR"),
    "schwyz": ("Schwyz", "SZ"), "obwalden": ("Obwalden", "OW"), "nidwalden": ("Nidwalden", "NW"),
    "glarus": ("Glarus", "GL"), "zug": ("Zug", "ZG"), "fribourg": ("Freiburg", "FR"),
    "solothurn": ("Solothurn", "SO"), "basel-city": ("Basel-Stadt", "BS"), "basel-stadt": ("Basel-Stadt", "BS"),
    "basel-landschaft": ("Basel-Landschaft", "BL"), "basel-land": ("Basel-Landschaft", "BL"),
    "schaffhausen": ("Schaffhausen", "SH"), "appenzell ausserrhoden": ("Appenzell Ausserrhoden", "AR"),
    "appenzell innerrhoden": ("Appenzell Innerrhoden", "AI"), "saint gallen": ("St. Gallen", "SG"),
    "st. gallen": ("St. Gallen", "SG"), "st gallen": ("St. Gallen", "SG"), "sankt gallen": ("St. Gallen", "SG"),
    "grisons": ("Graubünden", "GR"), "graubunden": ("Graubünden", "GR"), "aargau": ("Aargau", "AG"),
    "thurgau": ("Thurgau", "TG"), "ticino": ("Tessin", "TI"), "vaud": ("Waadt", "VD"),
    "valais": ("Wallis", "VS"), "neuchatel": ("Neuenburg", "NE"), "geneva": ("Genf", "GE"),
    "jura": ("Jura", "JU"),
}
CITIES = {"zurich": "Zürich", "geneva": "Genf", "lucerne": "Luzern", "saint gallen": "St. Gallen",
          "st gallen": "St. Gallen", "berne": "Bern", "basel": "Basel", "neuchatel": "Neuenburg",
          "fribourg": "Freiburg", "biel/bienne": "Biel/Bienne"}


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return s.strip().lower()


def _download() -> None:
    global _downloading, _reader
    try:
        GEO_DIR.mkdir(parents=True, exist_ok=True)
        today = date.today()
        months = [(today.year, today.month)]
        for _ in range(2):
            y, m = months[-1]
            months.append((y - 1, 12) if m == 1 else (y, m - 1))
        for y, m in months:
            url = f"https://download.db-ip.com/free/dbip-city-lite-{y}-{m:02d}.mmdb.gz"
            tmp_gz = GEO_DIR / "download.mmdb.gz"
            tmp_db = GEO_DIR / "download.mmdb"
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "SafeRide/1.0"})
                with urllib.request.urlopen(req, timeout=120) as r, open(tmp_gz, "wb") as f:
                    shutil.copyfileobj(r, f)
                with gzip.open(tmp_gz, "rb") as src, open(tmp_db, "wb") as dst:
                    shutil.copyfileobj(src, dst)
                tmp_gz.unlink(missing_ok=True)
                tmp_db.replace(DB_PATH)
                with _lock:
                    _reader = maxminddb.open_database(str(DB_PATH))
                log.info("GeoIP database loaded (%s-%02d)", y, m)
                return
            except Exception as e:  # noqa: BLE001
                log.warning("GeoIP download %s failed: %s", url, e)
                tmp_gz.unlink(missing_ok=True)
                tmp_db.unlink(missing_ok=True)
    finally:
        _downloading = False


def _ensure() -> None:
    global _reader, _downloading
    if _reader is None and DB_PATH.exists():
        with _lock:
            if _reader is None:
                try:
                    _reader = maxminddb.open_database(str(DB_PATH))
                except Exception as e:  # noqa: BLE001
                    log.warning("GeoIP open failed: %s", e)
    stale = not DB_PATH.exists() or (time.time() - DB_PATH.stat().st_mtime) > MAX_AGE_DAYS * 86400
    if stale and not _downloading:
        _downloading = True
        threading.Thread(target=_download, daemon=True).start()


def lookup(ip: str) -> Dict[str, str]:
    out = {"country": "", "country_name": "", "region": "", "canton": "", "city": ""}
    if not ip:
        return out
    _ensure()
    if _reader is None:
        return out
    try:
        rec: Optional[dict] = _reader.get(ip)
    except Exception:  # noqa: BLE001
        return out
    if not rec:
        return out
    country = rec.get("country") or {}
    out["country"] = country.get("iso_code", "")
    names = country.get("names") or {}
    out["country_name"] = names.get("de") or names.get("en", "")
    subs = rec.get("subdivisions") or []
    sub = (subs[0].get("names") or {}).get("en", "") if subs else ""
    city = ((rec.get("city") or {}).get("names") or {}).get("en", "")
    if out["country"] == "CH":
        name, code = CANTONS.get(_norm(sub), (sub, ""))
        out["region"], out["canton"] = name, code
        city = city.split(" (")[0]
        out["city"] = CITIES.get(_norm(city), city)
    else:
        out["region"], out["city"] = sub, city
    return out
