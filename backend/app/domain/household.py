"""Household budget estimates built from a city's prices.

Method
- Home size: bedrooms = 1 + ceil(kids / 2). Rent interpolates between the city's
  1- and 3-bedroom prices; buying sizes the flat at 45 m² + 20 m² per extra bedroom.
- Ownership: amortised mortgage at the city's rate, plus ~1%/yr of value for
  property tax and upkeep.
- Food and utilities scale with the OECD-modified equivalence scale
  (1.0 first adult, 0.5 each extra adult, 0.3 each child) — households share.
- Childcare: full-day pre-school for children under six; school-age kids are
  assumed to attend public school.
- Cars: depreciation over 8 years, fuel for ~1,000 km/month at 7 L/100 km, and
  ~4%/yr of the car's price for insurance and maintenance. Each car replaces one
  adult's transit pass.
- Income: average net salary × earners (default: up to two adults).
"""

import math
from dataclasses import asdict, dataclass
from typing import Literal

from .numbers import half_up

SQM_BASE = 45
SQM_PER_EXTRA_BEDROOM = 20
UPKEEP_RATE = 0.01
CAR_LIFETIME_MONTHS = 96
CAR_FUEL_LITRES = 70
CAR_RUNNING_RATE = 0.04


@dataclass(frozen=True)
class HouseholdInputs:
    adults: int = 1
    kids: int = 0
    cars: int = 0
    housing: Literal["rent", "buy"] = "rent"
    area: Literal["centre", "outside"] = "centre"
    young_kids: int | None = None
    earners: int | None = None
    down_payment: float = 0.2
    mortgage_years: int = 25

    @property
    def under_six(self) -> int:
        n = math.ceil(self.kids / 2) if self.young_kids is None else self.young_kids
        return max(0, min(n, self.kids))

    @property
    def wage_earners(self) -> int:
        n = min(self.adults, 2) if self.earners is None else self.earners
        return max(0, min(n, self.adults))

    @property
    def bedrooms(self) -> int:
        return 1 + math.ceil(self.kids / 2)

    @classmethod
    def from_partial(cls, data: dict) -> "HouseholdInputs":
        """Build from loosely-typed input (e.g. LLM output), clamping to valid ranges."""
        out = {}
        for key, (lo, hi) in {"adults": (1, 4), "kids": (0, 6), "cars": (0, 3)}.items():
            try:
                if data.get(key) is not None:
                    out[key] = max(lo, min(hi, int(data[key])))
            except (TypeError, ValueError):
                pass
        if data.get("housing") in ("rent", "buy"):
            out["housing"] = data["housing"]
        if data.get("area") in ("centre", "outside"):
            out["area"] = data["area"]
        return cls(**out)


def equivalence_scale(adults: int, kids: int) -> float:
    return 1 + 0.5 * (adults - 1) + 0.3 * kids


def monthly_mortgage(principal: float, annual_rate_pct: float, years: int) -> float:
    r = max(annual_rate_pct, 0.1) / 100 / 12
    n = years * 12
    return principal * r / (1 - (1 + r) ** -n)


def home_cost(p: dict, h: HouseholdInputs) -> dict:
    beds = h.bedrooms
    if h.housing == "rent":
        one, three = p[f"apt1_{h.area}"], p[f"apt3_{h.area}"]
        rent = one + (three - one) * (beds - 1) / 2  # linear between (and beyond) 1 and 3 bedrooms
        return {"housing": rent}

    sqm = SQM_BASE + SQM_PER_EXTRA_BEDROOM * (beds - 1)
    value = p[f"sqm_buy_{h.area}"] * sqm
    mortgage = monthly_mortgage(value * (1 - h.down_payment), p.get("interest_rate", 5.0), h.mortgage_years)
    upkeep = value * UPKEEP_RATE / 12
    return {"housing": mortgage + upkeep, "_value": value, "_down_payment": value * h.down_payment}


def estimate(profile: dict, h: HouseholdInputs) -> dict:
    p, b = profile["prices"], profile["breakdown"]
    scale = equivalence_scale(h.adults, h.kids)
    home = home_cost(p, h)

    passes = max(h.adults - h.cars, 0)
    per_pass = p.get("monthly_pass", b["transport"])
    taxis = max(b["transport"] - per_pass, 0) * h.adults
    car = h.cars * (
        p["car_price"] / CAR_LIFETIME_MONTHS + p["gasoline"] * CAR_FUEL_LITRES + p["car_price"] * CAR_RUNNING_RATE / 12
    )

    lines = {
        "housing": home["housing"],
        "groceries": b["groceries"] * scale,
        "dining": b["dining"] * (h.adults + 0.4 * h.kids),
        "transport": passes * per_pass + taxis + car,
        "utilities": b["utilities"] * (1 + 0.25 * (h.bedrooms - 1)),
        "lifestyle": b["lifestyle"] * (h.adults + 0.5 * h.kids),
        "childcare": h.under_six * p["pre_school"],
    }
    total = sum(lines.values())
    income = profile["salary"] * h.wage_earners

    result = {
        "inputs": {**asdict(h), "young_kids": h.under_six, "earners": h.wage_earners},
        "lines": {k: half_up(v) for k, v in lines.items()},
        "total": half_up(total),
        "range": [half_up(total * 0.88), half_up(total * 1.18)],
        "local_income": half_up(income),
        "income_share": half_up(total / income, 2) if income else None,
        "bedrooms": h.bedrooms,
    }
    if h.housing == "buy":
        result["purchase"] = {"price": half_up(home["_value"]), "down_payment": half_up(home["_down_payment"])}
    return result
