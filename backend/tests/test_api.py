from app.core.config import get_settings


def test_cities(client):
    cities = client.get("/api/cities").json()
    assert len(cities) == 160
    assert all(0 <= c["score"] <= 10 for c in cities)


def test_city_snapshot(client):
    d = client.get("/api/city/toronto").json()
    assert d["name"] == "Toronto, Canada"
    assert d["index"]["tier"] == "High"
    assert d["index"]["components"]["weather"]["value"] is None
    assert abs(sum(d["model"]["tier_probabilities"].values()) - 1) < 0.01


def test_expensive_beats_cheap(client):
    zurich = client.get("/api/city/zurich").json()["index"]["score"]
    delhi = client.get("/api/city/delhi").json()["index"]["score"]
    assert zurich > delhi + 4


def test_household_grows_with_family(client):
    single = client.get("/api/city/berlin/household").json()["total"]
    family = client.get("/api/city/berlin/household?adults=2&kids=2&cars=1").json()["total"]
    assert family > single * 1.8


def test_unknown_city_without_gemini(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", None)
    assert client.get("/api/city/atlantis").status_code == 404


def test_chat_fallback_extracts_household(client):
    r = client.post(
        "/api/chat",
        json={
            "session_id": "t1",
            "message": "Moving with my wife and two kids, renting in the suburbs, compare to Berlin",
            "city": "Lisbon, Portugal",
        },
    ).json()
    assert r["city"] == "Lisbon, Portugal"
    inputs = r["household"]["inputs"]
    assert {k: inputs[k] for k in ("adults", "kids", "cars", "housing", "area")} == {
        "adults": 2,
        "kids": 2,
        "cars": 0,
        "housing": "rent",
        "area": "outside",
    }
    assert "Berlin" in r["reply"]
