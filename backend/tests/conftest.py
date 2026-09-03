import pytest
from fastapi.testclient import TestClient

from app.core import store as store_mod

from app.api import snapshots
from app.api.routes import chat
from app.main import app


async def no_weather(city):
    return None


async def neutral_news(city):
    return {"sentiment": 0.0, "article_count": 0, "categories": {}}


@pytest.fixture(autouse=True)
def memory_store():
    """Every test gets a fresh in-memory SQLite store."""
    s = store_mod.Store(":memory:")
    store_mod.set_store(s)
    yield s
    store_mod.set_store(None)
    s.close()


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(snapshots, "get_weather", no_weather)
    monkeypatch.setattr(snapshots, "get_news", neutral_news)
    chat.chat_limit._hits.clear()
    return TestClient(app)
