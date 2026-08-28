import httpx
import pytest
from fastapi.testclient import TestClient

import app.main as main
from app.services import news


async def no_weather(city):
    return None


async def neutral_news(city):
    return {"sentiment": 0.0, "article_count": 0, "categories": {}}


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(main, "get_weather", no_weather)
    monkeypatch.setattr(main, "get_news", neutral_news)
    main.live_cache._store.clear()
    return TestClient(main.app)


def test_cities(client):
    cities = client.get("/api/cities").json()
    assert len(cities) == 160
    assert all(0 <= c["score"] <= 10 for c in cities)


def test_city_snapshot(client):
    d = client.get("/api/city/toronto").json()
    assert d["name"] == "Toronto, Canada"
    assert d["avoscore"]["tier"] == "High"
    assert d["avoscore"]["components"]["weather"]["value"] is None
    assert abs(sum(d["model"]["tier_probabilities"].values()) - 1) < 0.01


def test_expensive_beats_cheap(client):
    zurich = client.get("/api/city/zurich").json()["avoscore"]["score"]
    delhi = client.get("/api/city/delhi").json()["avoscore"]["score"]
    assert zurich > delhi + 4


def test_household_grows_with_family(client):
    single = client.get("/api/city/berlin/household").json()["total"]
    family = client.get("/api/city/berlin/household?adults=2&kids=2&cars=1").json()["total"]
    assert family > single * 1.8


def test_unknown_city_without_gemini(client, monkeypatch):
    monkeypatch.setattr(main.settings, "gemini_api_key", None)
    assert client.get("/api/city/atlantis").status_code == 404


def test_chat_fallback_extracts_household(client):
    r = client.post(
        "/api/chat",
        json={"session_id": "t1", "message": "Moving with my wife and two kids, renting in the suburbs, compare to Berlin", "city": "Lisbon, Portugal"},
    ).json()
    assert r["city"] == "Lisbon, Portugal"
    assert r["household"]["inputs"] == {"adults": 2, "kids": 2, "cars": 0, "housing": "rent", "area": "outside"}
    assert "Berlin" in r["reply"]


RSS = b"""<?xml version="1.0"?><rss><channel>
<item><title>Toronto rents fall again - City Daily</title><link>https://x/1</link>
<source>City Daily</source><pubDate>Mon, 28 Sep 2026 10:00:00 GMT</pubDate></item>
</channel></rss>"""


async def test_google_rss_parsing():
    transport = httpx.MockTransport(lambda req: httpx.Response(200, content=RSS))
    async with httpx.AsyncClient(transport=transport) as c:
        items = await news._google_rss(c, "Toronto, Canada", "rent")
    assert items == [
        {"title": "Toronto rents fall again", "url": "https://x/1", "source": "City Daily", "published": "2026-09-28T10:00:00+00:00"}
    ]
