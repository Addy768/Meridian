import httpx
import pytest

from app.core import http
from app.core.config import get_settings
from app.domain.engine import get_engine
from app.services import assistant
from tests.helpers import FakeUpstream


def test_session_persists_household_between_messages(client):
    sid = {"session_id": "persist"}
    client.post("/api/chat", json={**sid, "message": "Moving to Berlin with my wife and two kids"})
    r = client.post("/api/chat", json={**sid, "message": "and we'd buy in the suburbs"}).json()
    inputs = r["household"]["inputs"]
    assert r["city"] == "Berlin, Germany"
    assert (inputs["adults"], inputs["kids"], inputs["housing"], inputs["area"]) == (2, 2, "buy", "outside")


def test_reset_clears_session(client):
    client.post("/api/chat", json={"session_id": "reset", "message": "Thinking about Lisbon"})
    assert client.delete("/api/chat/reset").status_code == 204
    r = client.post("/api/chat", json={"session_id": "reset", "message": "what about rent?"}).json()
    assert r["city"] is None


def test_chat_is_rate_limited(client, monkeypatch):
    from app.api.routes import chat

    monkeypatch.setattr(chat.chat_limit, "limit", 3)
    codes = [client.post("/api/chat", json={"session_id": "rl", "message": "hi"}).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]


# ---- LLM output validation ----------------------------------------------------

GOOD = assistant.CityEstimate(
    housing=1100, groceries=180, dining=150, transport=90, utilities=170, lifestyle=90, salary=2400, sqm_buy_centre=5200
)


def test_plausible_rejects_out_of_range_estimates():
    ref = get_engine().reference()
    assert assistant.plausible(GOOD, ref, None) is not None
    absurd = GOOD.model_copy(update={"housing": 90_000})
    assert assistant.plausible(absurd, ref, None) is None


def test_plausible_anchors_to_country_prices():
    engine = get_engine()
    canada = engine.reference("Canada")
    inflated = GOOD.model_copy(update={"groceries": 450})  # within atlas range, far above Canadian norms
    out = assistant.plausible(inflated, engine.reference(), canada)
    assert out["groceries"] < 450


@pytest.fixture
def gemini(monkeypatch):
    """Fake Gemini: returns a canned JSON estimate for any structured call."""
    calls = []

    async def fake_generate(prompt, temperature=0.4, schema=None):
        calls.append(schema)
        if schema is assistant.CityEstimate:
            return GOOD.model_dump_json()
        return None

    monkeypatch.setattr(get_settings(), "gemini_api_key", "test-key")
    monkeypatch.setattr(assistant, "_generate", fake_generate)
    return calls


def test_unknown_city_is_estimated_when_place_exists(client, gemini):
    geo = {
        "results": [
            {"latitude": 44.6, "longitude": -63.6, "country": "Canada", "admin1": "Nova Scotia", "population": 400000}
        ]
    }
    FakeUpstream({"geocoding-api.open-meteo.com/v1/search": httpx.Response(200, json=geo)}).install()
    try:
        r = client.get("/api/city/halifax", params={"live": False})
        body = r.json()
        assert r.status_code == 200
        assert body["source"] == "estimated" and body["name"] == "Halifax, Canada"
        assert 0 <= body["index"]["score"] <= 10
        client.get("/api/city/halifax", params={"live": False})
        assert gemini.count(assistant.CityEstimate) == 1  # cached
    finally:
        http.set_client(None)


def test_unknown_place_is_404_even_with_gemini(client, gemini):
    FakeUpstream({"geocoding-api.open-meteo.com/v1/search": httpx.Response(200, json={})}).install()
    try:
        r = client.get("/api/city/atlantis", params={"live": False})
        assert r.status_code == 404 and "Couldn't find" in r.json()["detail"]
        assert gemini.count(assistant.CityEstimate) == 0
    finally:
        http.set_client(None)
