"""Local headlines by channel, scored for sentiment.

Uses NewsData.io when NEWSDATA_API_KEY is set, otherwise Google News RSS (free, no key).

Scoring pipeline:
1. keep only headlines that actually name the city
2. drop duplicates (the same story syndicated across outlets and channels)
3. VADER sentiment with a cost-of-living lexicon (eviction, layoffs, affordable…)
4. recency-weighted mean (5-day half-life)
5. shrink toward neutral when there are only a few headlines, so two stories
   can't swing a city's index as hard as twenty
"""

import asyncio
import logging
import re
import xml.etree.ElementTree as ET
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime

from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

from ..core import http
from ..core.config import get_settings
from .geo import parse_name

log = logging.getLogger(__name__)

CHANNELS = {
    "safety": "crime OR police OR safety OR shooting OR theft",
    "economy": "rent OR housing OR prices OR jobs OR economy OR wages",
    "transport": "transit OR traffic OR subway OR bus OR train",
    "events": "festival OR events OR concert OR museum",
}

PER_CHANNEL = 6
WINDOW_DAYS = 14
HALF_LIFE_DAYS = 5
SHRINK_K = 4  # pseudo-count of neutral headlines

# Words VADER underrates for cost-of-living news (scale: -4 … +4)
DOMAIN_LEXICON = {
    "affordable": 1.8,
    "affordability": 0.6,
    "eviction": -2.4,
    "evictions": -2.4,
    "homeless": -1.8,
    "homelessness": -1.8,
    "layoff": -2.2,
    "layoffs": -2.2,
    "inflation": -1.6,
    "shortage": -1.4,
    "shortages": -1.4,
    "strike": -1.3,
    "strikes": -1.3,
    "outage": -1.6,
    "delays": -1.0,
    "delayed": -1.0,
    "shooting": -2.6,
    "stabbing": -2.6,
    "robbery": -2.2,
    "burglary": -2.0,
    "theft": -1.8,
    "unaffordable": -2.2,
    "hike": -1.2,
    "hikes": -1.2,
    "soar": -0.8,
    "soaring": -0.8,
    "surge": -0.4,
    "opens": 0.8,
    "reopens": 1.0,
    "expands": 0.9,
    "record-low": 1.2,
    "upgrade": 1.0,
    "festival": 1.2,
}

_vader = SentimentIntensityAnalyzer()
_vader.lexicon.update(DOMAIN_LEXICON)


def sentiment(text: str) -> float:
    return round(_vader.polarity_scores(text)["compound"], 3)


# ---- relevance & dedupe ------------------------------------------------------


def city_pattern(name: str) -> re.Pattern:
    city, _, _ = parse_name(name)
    return re.compile(rf"\b{re.escape(city)}\b", re.I)


def _tokens(title: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9']+", title.lower()) if len(w) > 2}


def is_duplicate(title: str, seen: list[set[str]], threshold: float = 0.6) -> bool:
    toks = _tokens(title)
    for other in seen:
        union = toks | other
        if union and len(toks & other) / len(union) >= threshold:
            return True
    seen.append(toks)
    return False


# ---- scoring -----------------------------------------------------------------


def age_days(published: str | None, now: datetime) -> float:
    if not published:
        return WINDOW_DAYS / 2
    try:
        dt = datetime.fromisoformat(published.replace("Z", "+00:00").replace(" ", "T"))
    except ValueError:
        return WINDOW_DAYS / 2
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return max((now - dt).total_seconds() / 86400, 0)


def aggregate(articles: list[dict], now: datetime) -> tuple[float | None, float]:
    """Recency-weighted mean sentiment, shrunk toward 0 by evidence. Returns (score, confidence)."""
    if not articles:
        return None, 0.0
    weights = [0.5 ** (age_days(a["published"], now) / HALF_LIFE_DAYS) for a in articles]
    total = sum(weights)
    mean = sum(w * a["sentiment"] for w, a in zip(weights, articles, strict=False)) / total
    confidence = total / (total + SHRINK_K)
    return round(mean * confidence, 3), round(confidence, 3)


# ---- sources -----------------------------------------------------------------


def _clean_title(title: str, source: str) -> str:
    if source and title.endswith(f" - {source}"):
        title = title[: -len(source) - 3]
    return title.strip()


async def _google_rss(name: str, query: str) -> list[dict]:
    city, _, country = parse_name(name)
    resp = await http.get(
        "https://news.google.com/rss/search",
        params={
            "q": f'"{city}" {country or ""} ({query}) when:{WINDOW_DAYS}d',
            "hl": "en",
            "gl": "US",
            "ceid": "US:en",
        },
    )
    resp.raise_for_status()
    items = []
    for item in ET.fromstring(resp.content).iter("item"):
        source = item.findtext("source") or ""
        pub = item.findtext("pubDate")
        items.append(
            {
                "title": _clean_title(item.findtext("title") or "", source),
                "url": item.findtext("link"),
                "source": source,
                "published": parsedate_to_datetime(pub).isoformat() if pub else None,
            }
        )
    return items


async def _newsdata(name: str, query: str, key: str) -> list[dict]:
    city, _, _ = parse_name(name)
    data = await http.get_json(
        "https://newsdata.io/api/1/latest",
        params={"apikey": key, "q": f'"{city}" AND ({query})', "language": "en", "size": 10},
    )
    return [
        {
            "title": (a.get("title") or "").strip(),
            "url": a.get("link"),
            "source": a.get("source_name") or a.get("source_id") or "",
            "published": a.get("pubDate"),
        }
        for a in data.get("results", [])
    ]


async def _fetch_channel(name: str, query: str) -> list[dict]:
    key = get_settings().newsdata_api_key
    if key:
        try:
            return await _newsdata(name, query, key)
        except Exception as exc:
            log.info("newsdata failed, falling back to RSS: %s", exc)
    try:
        return await _google_rss(name, query)
    except Exception as exc:
        log.warning("news unavailable for %s: %s", name, exc)
        return []


async def get_news(name: str) -> dict:
    now = datetime.now(UTC)
    raw = await asyncio.gather(*(_fetch_channel(name, q) for q in CHANNELS.values()))
    mentions_city = city_pattern(name)
    seen: list[set[str]] = []

    categories, everything = {}, []
    for channel, articles in zip(CHANNELS, raw, strict=False):
        kept = []
        for a in articles:
            if not a["title"] or not mentions_city.search(a["title"]) or is_duplicate(a["title"], seen):
                continue
            if age_days(a["published"], now) > WINDOW_DAYS:
                continue
            a["sentiment"] = sentiment(a["title"])
            kept.append(a)
            if len(kept) == PER_CHANNEL:
                break
        score, confidence = aggregate(kept, now)
        categories[channel] = {"articles": kept, "sentiment": score, "confidence": confidence}
        everything += kept

    score, confidence = aggregate(everything, now)
    return {"sentiment": score, "confidence": confidence, "article_count": len(everything), "categories": categories}
