def test_countries_aggregate_every_city_once(client):
    countries = client.get("/api/countries").json()
    assert sum(c["cities"] for c in countries) == 160
    assert len({c["country"] for c in countries}) == len(countries)
    scores = [c["median_score"] for c in countries]
    assert scores == sorted(scores, reverse=True)


def test_country_extremes_belong_to_that_country(client):
    countries = {c["country"]: c for c in client.get("/api/countries").json()}
    canada = countries["Canada"]
    assert canada["cities"] >= 5
    cities = {c["slug"]: c for c in client.get("/api/cities", params={"country": "Canada"}).json()}
    assert canada["cheapest"] in cities and canada["priciest"] in cities
    assert cities[canada["cheapest"]]["score"] <= cities[canada["priciest"]]["score"]


def test_single_city_country(client):
    countries = {c["country"]: c for c in client.get("/api/countries").json()}
    singles = [c for c in countries.values() if c["cities"] == 1]
    assert singles and all(c["cheapest"] == c["priciest"] for c in singles)
