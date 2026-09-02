def test_filters_and_sorting(client):
    cheap = client.get("/api/cities", params={"tier": "Low", "sort": "monthly", "order": "asc"}).json()
    assert cheap and all(c["tier"] == "Low" for c in cheap)
    assert [c["monthly"] for c in cheap] == sorted(c["monthly"] for c in cheap)

    canada = client.get("/api/cities", params={"country": "canada"}).json()
    assert {c["country"] for c in canada} == {"Canada"} and len(canada) >= 5

    page = client.get("/api/cities", params={"limit": 3, "offset": 3}).json()
    full = client.get("/api/cities").json()
    assert page == full[3:6]


def test_similar_cities_are_ranked_and_cheaper_option(client):
    sim = client.get("/api/city/toronto/similar", params={"k": 5}).json()
    assert len(sim) == 5 and "toronto-canada" not in {c["slug"] for c in sim}
    assert [c["similarity"] for c in sim] == sorted((c["similarity"] for c in sim), reverse=True)

    toronto = next(c for c in client.get("/api/cities").json() if c["slug"] == "toronto-canada")
    cheaper = client.get("/api/city/toronto/similar", params={"cheaper": True}).json()
    assert all(c["score"] < toronto["score"] for c in cheaper)


def test_similar_unknown_city_is_404(client):
    r = client.get("/api/city/atlantis/similar")
    assert r.status_code == 404 and r.json()["code"] == "not_found"


def test_discover_with_budget_respects_ceiling(client):
    r = client.get("/api/discover", params={"adults": 2, "kids": 1, "budget": 2500}).json()
    assert r and all(c["household_total"] <= 2500 for c in r)
    assert [c["headroom"] for c in r] == sorted((c["headroom"] for c in r), reverse=True)


def test_discover_with_income_uses_70_percent_rule(client):
    r = client.get("/api/discover", params={"income": 4000, "limit": 160}).json()
    assert r and all(c["household_total"] <= 2800 for c in r)


def test_discover_rejects_both_budget_and_income(client):
    r = client.get("/api/discover", params={"budget": 2000, "income": 4000})
    assert r.status_code == 400
