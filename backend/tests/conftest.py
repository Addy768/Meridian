import pytest
from fastapi.testclient import TestClient

from app.api import snapshots
from app.api.routes import chat
from app.main import app


async def no_weather(city):
    return None


async def neutral_news(city):
    return {"sentiment": 0.0, "article_count": 0, "categories": {}}


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(snapshots, "get_weather", no_weather)
    monkeypatch.setattr(snapshots, "get_news", neutral_news)
    snapshots.live_cache._store.clear()
    chat.sessions.clear()
    return TestClient(app)
