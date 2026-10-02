"""Invariants the budget model must hold for every city, not just the ones we spot-check."""

import itertools

import pytest

from app.domain import household as hh
from app.domain.engine import get_engine

engine = get_engine()
PROFILES = [engine.profile(i) for i in range(len(engine.df))]
IDS = [p["slug"] for p in PROFILES]


@pytest.mark.parametrize("profile", PROFILES, ids=IDS)
def test_more_people_never_costs_less(profile):
    for kids in range(4):
        smaller = hh.estimate(profile, hh.HouseholdInputs(adults=2, kids=kids))
        bigger = hh.estimate(profile, hh.HouseholdInputs(adults=2, kids=kids + 1))
        assert bigger["total"] >= smaller["total"]
    assert (
        hh.estimate(profile, hh.HouseholdInputs(adults=3))["total"]
        > hh.estimate(profile, hh.HouseholdInputs(adults=2))["total"]
    )


@pytest.mark.parametrize("profile", PROFILES, ids=IDS)
def test_estimates_are_well_formed(profile):
    for adults, kids, cars, housing, area in itertools.product(
        (1, 2), (0, 2), (0, 1), ("rent", "buy"), ("centre", "outside")
    ):
        r = hh.estimate(profile, hh.HouseholdInputs(adults=adults, kids=kids, cars=cars, housing=housing, area=area))
        assert all(v >= 0 for v in r["lines"].values())
        assert abs(sum(r["lines"].values()) - r["total"]) <= len(r["lines"])  # rounding only
        assert r["range"][0] <= r["total"] <= r["range"][1]
        assert (r.get("purchase") is not None) == (housing == "buy")


@pytest.mark.parametrize("profile", PROFILES, ids=IDS)
def test_bigger_deposit_never_raises_the_monthly_cost(profile):
    payments = [
        hh.estimate(profile, hh.HouseholdInputs(housing="buy", down_payment=d))["lines"]["housing"]
        for d in (0.1, 0.2, 0.35, 0.5)
    ]
    assert payments == sorted(payments, reverse=True)
