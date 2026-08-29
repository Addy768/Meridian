"""City news by category with VADER sentiment.

Uses NewsData.io when NEWSDATA_API_KEY is set, otherwise Google News RSS (no key).
"""

import asyncio
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

import httpx
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

from ..core.config import get_settings

_vader = SentimentIntensityAnalyzer()

TOPICS = {
    "safety": "crime OR police OR safety",
    "economy": "rent OR housing OR prices OR jobs OR economy",
    "transport": "transit OR traffic OR subway OR bus",
    "events": "festival OR events OR concert",
}

PER_TOPIC = 5


def sentiment(text: str) -> float:
    return round(_vader.polarity_scores(text)["compound"], 3)


def _short(city: str) -> str:
    return city.split(",")[0].strip()


async def _google_rss(client: httpx.AsyncClient, city: str, query: str) -> list[dict]:
    r = await client.get(
        "https://news.google.com/rss/search",
        params={"q": f'"{_short(city)}" ({query}) when:14d', "hl": "en", "gl": "US", "ceid": "US:en"},
    )
    root = ET.fromstring(r.content)
    items = []
    for item in root.iter("item"):
        title = item.findtext("title") or ""
        source = item.findtext("source") or ""
        if source and title.endswith(f" - {source}"):
            title = title[: -len(source) - 3]
        pub = item.findtext("pubDate")
        items.append(
            {
                "title": title,
                "url": item.findtext("link"),
                "source": source,
                "published": parsedate_to_datetime(pub).isoformat() if pub else None,
            }
        )
        if len(items) == PER_TOPIC:
            break
    return items


async def _newsdata(client: httpx.AsyncClient, city: str, query: str, key: str) -> list[dict]:
    r = await client.get(
        "https://newsdata.io/api/1/latest",
        params={"apikey": key, "q": f"{_short(city)} AND ({query})", "language": "en", "size": PER_TOPIC},
    )
    r.raise_for_status()
    return [
        {
            "title": a.get("title") or "",
            "url": a.get("link"),
            "source": a.get("source_name") or a.get("source_id") or "",
            "published": a.get("pubDate"),
        }
        for a in r.json().get("results", [])
    ]


async def get_news(city: str) -> dict:
    key = get_settings().newsdata_api_key

    async with httpx.AsyncClient(timeout=8, follow_redirects=True) as client:

        async def fetch(topic: str, query: str) -> tuple[str, list[dict]]:
            try:
                if key:
                    try:
                        return topic, await _newsdata(client, city, query, key)
                    except httpx.HTTPError:
                        pass
                return topic, await _google_rss(client, city, query)
            except (httpx.HTTPError, ET.ParseError):
                return topic, []

        results = await asyncio.gather(*(fetch(t, q) for t, q in TOPICS.items()))

    categories = {}
    all_scores = []
    for topic, articles in results:
        for a in articles:
            a["sentiment"] = sentiment(a["title"])
            all_scores.append(a["sentiment"])
        scores = [a["sentiment"] for a in articles]
        categories[topic] = {
            "articles": articles,
            "sentiment": round(sum(scores) / len(scores), 3) if scores else None,
        }

    overall = round(sum(all_scores) / len(all_scores), 3) if all_scores else None
    return {"sentiment": overall, "article_count": len(all_scores), "categories": categories}
