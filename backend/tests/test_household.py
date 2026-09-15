import pytest

from app.domain import household as hh
from app.domain.engine import get_engine
from app.domain.numbers import half_up


@pytest.fixture(scope="module")
def berlin():
    e = get_engine()
    return e.profile(e.find("berlin"))


def test_equivalence_scale():
    assert hh.equivalence_scale(1, 0) == 1
    assert hh.equivalence_scale(2, 2) == pytest.approx(2.1)


def test_mortgage_formula_matches_known_value():
    # $300k at 5% over 25 years ≈ $1,753.77/month
    assert hh.monthly_mortgage(300_000, 5, 25) == pytest.approx(1753.77, abs=0.05)


def test_bedrooms_and_rent_interpolation(berlin):
    p = berlin["prices"]
    solo = hh.estimate(berlin, hh.HouseholdInputs())
    two_kids = hh.estimate(berlin, hh.HouseholdInputs(adults=2, kids=2))
    assert solo["bedrooms"] == 1 and two_kids["bedrooms"] == 2
    assert solo["lines"]["housing"] == half_up(p["apt1_centre"])
    assert p["apt1_centre"] < two_kids["lines"]["housing"] < p["apt3_centre"]


def test_childcare_only_for_under_six(berlin):
    school_age = hh.estimate(berlin, hh.HouseholdInputs(adults=2, kids=2, young_kids=0))
    toddlers = hh.estimate(berlin, hh.HouseholdInputs(adults=2, kids=2, young_kids=2))
    assert school_age["lines"]["childcare"] == 0
    assert toddlers["lines"]["childcare"] == half_up(2 * berlin["prices"]["pre_school"])


def test_car_replaces_a_transit_pass(berlin):
    no_car = hh.estimate(berlin, hh.HouseholdInputs(adults=2))
    one_car = hh.estimate(berlin, hh.HouseholdInputs(adults=2, cars=1))
    pass_price = berlin["prices"]["monthly_pass"]
    car_only = one_car["lines"]["transport"] - no_car["lines"]["transport"] + pass_price
    assert car_only > pass_price  # owning a car costs more than the pass it replaces


def test_buying_reports_price_and_bigger_deposit_lowers_payment(berlin):
    low = hh.estimate(berlin, hh.HouseholdInputs(housing="buy", down_payment=0.1))
    high = hh.estimate(berlin, hh.HouseholdInputs(housing="buy", down_payment=0.4))
    assert low["purchase"]["price"] == high["purchase"]["price"]
    assert high["purchase"]["down_payment"] > low["purchase"]["down_payment"]
    assert high["lines"]["housing"] < low["lines"]["housing"]


def test_single_earner_raises_income_share(berlin):
    two = hh.estimate(berlin, hh.HouseholdInputs(adults=2))
    one = hh.estimate(berlin, hh.HouseholdInputs(adults=2, earners=1))
    assert one["income_share"] == pytest.approx(two["income_share"] * 2, rel=0.02)


def test_from_partial_clamps_llm_output():
    h = hh.HouseholdInputs.from_partial({"adults": "9", "kids": -2, "cars": "x", "housing": "lease", "area": "outside"})
    assert (h.adults, h.kids, h.cars, h.housing, h.area) == (4, 0, 0, "rent", "outside")


def test_household_endpoint_accepts_new_parameters(client):
    r = client.get(
        "/api/city/berlin/household",
        params={"adults": 2, "kids": 1, "housing": "buy", "down_payment": 0.3, "mortgage_years": 30},
    )
    body = r.json()
    assert r.status_code == 200
    assert body["inputs"]["mortgage_years"] == 30 and body["purchase"]["price"] > 0
    assert client.get("/api/city/berlin/household", params={"down_payment": 0.01}).status_code == 422


def test_half_up_matches_javascript_rounding():
    assert half_up(122.5) == 123 and half_up(896.5) == 897
    assert half_up(0.125, 2) == 0.13
