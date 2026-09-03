import httpx
import pytest

from app.core import http
from tests.helpers import FakeUpstream

FX = "api.frankfurter.dev/v1/latest"


@pytest.fixture
def fx_up():
    fake = FakeUpstream({FX: httpx.Response(200, json={"base": "USD", "rates": {"CAD": 1.4, "EUR": 0.9}})}).install()
    yield fake
    http.set_client(None)


def test_usd_needs_no_rates(client):
    # no fake upstream installed: USD must never call out
    r = client.get("/api/city/berlin/household").json()
    assert r["currency"] == "USD"


def test_city_and_household_convert_money_only(client, fx_up):
    usd = client.get("/api/city/toronto", params={"live": False}).json()
    cad = client.get("/api/city/toronto", params={"live": False, "currency": "cad"}).json()
    assert cad["currency"] == "CAD"
    assert cad["monthly"] == round(usd["monthly"] * 1.4)
    assert cad["breakdown"]["housing"] == round(usd["breakdown"]["housing"] * 1.4)
    assert cad["prices"]["interest_rate"] == usd["prices"]["interest_rate"]
    assert cad["index"] == usd["index"]

    h = client.get("/api/city/toronto/household", params={"housing": "buy", "currency": "EUR"}).json()
    h_usd = client.get("/api/city/toronto/household", params={"housing": "buy"}).json()
    assert h["total"] == round(h_usd["total"] * 0.9) and h["purchase"]["price"] == round(
        h_usd["purchase"]["price"] * 0.9
    )
    assert fx_up.count(FX) == 1  # rates cached


def test_discover_reads_budget_in_currency(client, fx_up):
    in_cad = client.get("/api/discover", params={"budget": 1400, "currency": "CAD", "limit": 160}).json()
    in_usd = client.get("/api/discover", params={"budget": 1000, "limit": 160}).json()
    assert {c["slug"] for c in in_cad} == {c["slug"] for c in in_usd}
    assert all(c["household_total"] <= 1400 for c in in_cad)


def test_unknown_currency_is_rejected(client, fx_up):
    r = client.get("/api/city/toronto", params={"live": False, "currency": "XYZ"})
    assert r.status_code == 400 and "Unsupported currency" in r.json()["detail"]


def test_currencies_endpoint(client, fx_up):
    assert client.get("/api/currencies").json() == ["CAD", "EUR", "USD"]


def test_fx_outage_returns_503(client):
    http.set_client(httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(500))))
    try:
        r = client.get("/api/city/toronto", params={"live": False, "currency": "EUR"})
        assert r.status_code == 503 and r.json()["code"] == "fx_unavailable"
    finally:
        http.set_client(None)
