import httpx
import pytest

from app.core import http
from app.domain import household as hh
from app.domain.engine import get_engine
from app.domain.equivalence import salary_equivalent
from tests.helpers import FakeUpstream


@pytest.fixture(scope="module")
def cities():
    e = get_engine()
    return e.profile(e.find("toronto")), e.profile(e.find("berlin"))


def test_same_lifestyle_keeps_leftover_money(cities):
    toronto, berlin = cities
    r = salary_equivalent(toronto, berlin, hh.HouseholdInputs(adults=2, kids=1), 6000)
    leftover_toronto = 6000 - r["origin"]["household_total"]
    leftover_berlin = r["same_lifestyle"] - r["destination"]["household_total"]
    assert abs(leftover_toronto - leftover_berlin) <= 1
    assert r["same_lifestyle"] < 6000  # Berlin is cheaper


def test_same_savings_rate_scales_by_cost_ratio(cities):
    toronto, berlin = cities
    r = salary_equivalent(toronto, berlin, hh.HouseholdInputs(), 4000)
    assert r["same_savings_rate"] == pytest.approx(4000 * r["cost_ratio"], abs=5)


def test_moving_to_same_city_changes_nothing(cities):
    toronto, _ = cities
    r = salary_equivalent(toronto, toronto, hh.HouseholdInputs(kids=2), 5000)
    assert r["same_lifestyle"] == r["same_savings_rate"] == 5000


def test_endpoint(client):
    r = client.get("/api/equivalent", params={"from": "toronto", "to": "lisbon", "salary": 5000, "adults": 2})
    body = r.json()
    assert r.status_code == 200
    assert body["origin"]["slug"] == "toronto-canada" and body["destination"]["slug"] == "lisbon-portugal"
    assert set(body["lines"]) >= {"housing", "groceries", "childcare"}


def test_endpoint_converts_currency(client):
    http.set_client(
        httpx.AsyncClient(
            transport=httpx.MockTransport(
                FakeUpstream({"api.frankfurter.dev/v1/latest": httpx.Response(200, json={"rates": {"CAD": 1.4}})})
            )
        )
    )
    try:
        usd = client.get("/api/equivalent", params={"from": "toronto", "to": "lisbon", "salary": 5000}).json()
        cad = client.get(
            "/api/equivalent", params={"from": "toronto", "to": "lisbon", "salary": 7000, "currency": "CAD"}
        ).json()
        assert cad["currency"] == "CAD" and cad["salary"] == 7000
        assert abs(cad["same_lifestyle"] - usd["same_lifestyle"] * 1.4) <= 2
    finally:
        http.set_client(None)


def test_endpoint_validation(client):
    assert client.get("/api/equivalent", params={"from": "toronto", "to": "lisbon"}).status_code == 422
    assert client.get("/api/equivalent", params={"from": "toronto", "to": "atlantis", "salary": 1}).status_code == 404
