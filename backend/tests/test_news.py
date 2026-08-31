from datetime import datetime, timedelta, timezone

import httpx
import pytest

from app.core import http
from app.services import news
from tests.helpers import FakeUpstream

NOW = datetime(2026, 10, 1, 12, tzinfo=timezone.utc)


def rss(*items: tuple[str, str, int]) -> bytes:
    body = "".join(
        f"<item><title>{title} - {src}</title><link>https://x/{i}</link><source>{src}</source>"
        f"<pubDate>{(datetime.now(timezone.utc) - timedelta(days=age)).strftime('%a, %d %b %Y %H:%M:%S GMT')}</pubDate></item>"
        for i, (title, src, age) in enumerate(items)
    )
    return f'<?xml version="1.0"?><rss><channel>{body}</channel></rss>'.encode()


def test_domain_lexicon_reads_cost_of_living_news():
    assert news.sentiment("Toronto evictions climb as rents soar") < -0.3
    assert news.sentiment("Lisbon approves affordable homes near metro") > 0.3


def test_duplicate_detection_catches_syndicated_titles():
    seen: list[set[str]] = []
    assert not news.is_duplicate("Toronto transit strike disrupts morning commute", seen)
    assert news.is_duplicate("Toronto transit strike disrupts the morning commute", seen)
    assert not news.is_duplicate("Toronto opens new library branch", seen)


def test_recent_headlines_weigh_more():
    old_bad = {"sentiment": -0.8, "published": (NOW - timedelta(days=12)).isoformat()}
    new_good = {"sentiment": 0.8, "published": (NOW - timedelta(hours=3)).isoformat()}
    score, _ = news.aggregate([old_bad, new_good], NOW)
    assert score > 0


def test_few_headlines_are_shrunk_toward_neutral():
    one, c1 = news.aggregate([{"sentiment": -0.9, "published": NOW.isoformat()}], NOW)
    many, c10 = news.aggregate([{"sentiment": -0.9, "published": NOW.isoformat()}] * 10, NOW)
    assert -0.9 < many < one < 0
    assert c1 < c10 < 1


@pytest.fixture
def feed():
    items = rss(
        ("Toronto police report drop in break-ins", "City Desk", 1),
        ("Toronto police report a drop in break-ins", "Wire", 1),  # syndicated duplicate
        ("Ontario premier visits Ottawa", "Wire", 2),  # doesn't name the city
        ("Toronto shooting investigated overnight", "Metro", 3),
    )
    fake = FakeUpstream({"news.google.com/rss/search": httpx.Response(200, content=items)}).install()
    yield fake
    http.set_client(None)


async def test_get_news_filters_dedupes_and_scores(feed):
    out = await news.get_news("Toronto, Canada")
    safety = out["categories"]["safety"]["articles"]
    assert [a["title"] for a in safety] == ["Toronto police report drop in break-ins", "Toronto shooting investigated overnight"]
    assert safety[0]["source"] == "City Desk"
    # same feed serves every channel, so later channels only see duplicates
    assert out["article_count"] == 2
    assert out["categories"]["events"]["articles"] == []
    assert -1 < out["sentiment"] < 0 and 0 < out["confidence"] < 1
    assert feed.count("news.google.com/rss/search") == 4
