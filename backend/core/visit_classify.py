"""Classify a visit: traffic source/channel from referrer + UTM, device/browser/OS from user agent."""
from __future__ import annotations

import re
from typing import Tuple
from urllib.parse import urlparse

BOT_RE = re.compile(
    r"bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|"
    r"whatsapp|telegram|python|curl|wget|axios|node-fetch|go-http|java/|monitor|uptime|"
    r"pingdom|semrush|ahrefs|scan|httpclient|okhttp|phantom|puppeteer|playwright",
    re.I,
)
PAID_MEDIUMS = {"cpc", "ppc", "paid", "paidsearch", "paid_search", "paid-social", "paidsocial", "paid_social", "sem", "display", "ads"}

SEARCH = [
    ("google", "Google"), ("bing", "Bing"), ("duckduckgo", "DuckDuckGo"), ("yahoo", "Yahoo"),
    ("ecosia", "Ecosia"), ("search.ch", "search.ch"), ("qwant", "Qwant"), ("startpage", "Startpage"),
    ("search.brave.com", "Brave Search"), ("yandex", "Yandex"), ("chatgpt", "ChatGPT"), ("perplexity", "Perplexity"),
]
SOCIAL = [
    ("instagram", "Instagram"), ("facebook", "Facebook"), ("fb.com", "Facebook"), ("fb.me", "Facebook"),
    ("tiktok", "TikTok"), ("youtube", "YouTube"), ("youtu.be", "YouTube"), ("linkedin", "LinkedIn"),
    ("lnkd.in", "LinkedIn"), ("t.co", "X / Twitter"), ("twitter", "X / Twitter"), ("x.com", "X / Twitter"),
    ("pinterest", "Pinterest"), ("whatsapp", "WhatsApp"), ("snapchat", "Snapchat"), ("threads", "Threads"),
    ("reddit", "Reddit"),
]
UTM_NAMES = {
    "google-business": "Google Unternehmensprofil", "gbp": "Google Unternehmensprofil",
    "google_business": "Google Unternehmensprofil", "google": "Google", "instagram": "Instagram",
    "ig": "Instagram", "facebook": "Facebook", "fb": "Facebook", "tiktok": "TikTok",
    "newsletter": "Newsletter", "email": "E-Mail", "whatsapp": "WhatsApp", "youtube": "YouTube",
}
CHANNEL_SEARCH = "Suchmaschine"
CHANNEL_SOCIAL = "Soziale Medien"
CHANNEL_PAID = "Bezahlte Werbung"
CHANNEL_REFERRAL = "Andere Website"
CHANNEL_DIRECT = "Direkt"
CHANNEL_EMAIL = "E-Mail"
CHANNEL_CAMPAIGN = "Kampagne"


def is_bot(ua: str) -> bool:
    return not ua or bool(BOT_RE.search(ua))


SOCIAL_NAMES = {n for _, n in SOCIAL}
SEARCH_NAMES = {n for _, n in SEARCH}


def _match(host: str, table) -> str:
    """Domain needles (with a dot) match the host or a subdomain; brand needles match a whole host label."""
    host = (host or "").strip().lower()
    labels = host.split(".")
    for needle, name in table:
        if "." in needle:
            if host == needle or host.endswith("." + needle):
                return name
        elif needle in labels:
            return name
    return ""


def ref_host(ref: str) -> str:
    try:
        host = urlparse(ref).hostname or ""
    except ValueError:
        return ""
    return host[4:] if host.startswith("www.") else host


def classify_source(*, ref: str, utm_source: str, utm_medium: str, gclid: bool, fbclid: bool, ua: str) -> Tuple[str, str]:
    """Return (source label, channel)."""
    host = ref_host(ref)
    src = (utm_source or "").strip().lower()
    medium = (utm_medium or "").strip().lower()
    paid = medium in PAID_MEDIUMS
    if gclid or (src in ("google", "adwords", "googleads", "google-ads") and paid):
        return "Google Ads", CHANNEL_PAID
    if src:
        label = UTM_NAMES.get(src) or _match(src, SOCIAL) or _match(src, SEARCH) or utm_source.strip()[:60]
        if paid:
            return f"{label} (Werbung)", CHANNEL_PAID
        if medium in ("email", "newsletter", "e-mail") or label in ("Newsletter", "E-Mail"):
            return label, CHANNEL_EMAIL
        if label in SOCIAL_NAMES:
            return label, CHANNEL_SOCIAL
        if label in SEARCH_NAMES or label == "Google Unternehmensprofil":
            return label, CHANNEL_SEARCH
        return label, CHANNEL_CAMPAIGN
    if host:
        social = _match(host, SOCIAL)
        if social:
            return social, CHANNEL_SOCIAL
        search = _match(host, SEARCH)
        if search:
            return search, CHANNEL_SEARCH
        return host[:80], CHANNEL_REFERRAL
    u = ua or ""
    if "Instagram" in u:
        return "Instagram", CHANNEL_SOCIAL
    if "FBAN" in u or "FBAV" in u or fbclid:
        return "Facebook", CHANNEL_SOCIAL
    if "TikTok" in u or "musical_ly" in u:
        return "TikTok", CHANNEL_SOCIAL
    return "Direkt", CHANNEL_DIRECT


def device_of(ua: str, width: int = 0, touch_points: int = 0) -> str:
    u = (ua or "").lower()
    if "ipad" in u or ("macintosh" in u and touch_points > 1):
        return "Tablet"
    if "tablet" in u or ("android" in u and "mobile" not in u):
        return "Tablet"
    if "mobi" in u or "iphone" in u or "android" in u:
        return "Handy"
    if width and width < 768:
        return "Handy"
    return "Computer"


def browser_of(ua: str) -> str:
    u = ua or ""
    for needle, name in (
        ("Instagram", "Instagram-App"), ("FBAN", "Facebook-App"), ("FBAV", "Facebook-App"),
        ("TikTok", "TikTok-App"), ("Edg", "Edge"), ("SamsungBrowser", "Samsung Internet"),
        ("OPR/", "Opera"), ("Firefox", "Firefox"), ("FxiOS", "Firefox"), ("CriOS", "Chrome"),
        ("Chrome", "Chrome"), ("Safari", "Safari"),
    ):
        if needle in u:
            return name
    return "Andere"


def os_of(ua: str, touch_points: int = 0) -> str:
    u = ua or ""
    if re.search(r"iPhone|iPad|iPod", u) or ("Macintosh" in u and touch_points > 1):
        return "iOS"
    for needle, name in (("Android", "Android"), ("Windows", "Windows"), ("CrOS", "ChromeOS"),
                         ("Mac OS X", "macOS"), ("Linux", "Linux")):
        if needle in u:
            return name
    return "Andere"
