"""Household budget estimates built from a city's prices."""

from dataclasses import asdict, dataclass
from typing import Literal


@dataclass(frozen=True)
class HouseholdInputs:
    adults: int = 1
    kids: int = 0
    cars: int = 0
    housing: Literal["rent", "buy"] = "rent"
    area: Literal["centre", "outside"] = "centre"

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


def estimate(profile: dict, h: HouseholdInputs) -> dict:
    p = profile["prices"]
    b = profile["breakdown"]
    family = h.adults > 1 or h.kids > 0

    if h.housing == "buy":
        sqm = 90 if family else 55
        principal = p[f"sqm_buy_{h.area}"] * sqm * 0.8  # 20% down
        r = max(p.get("interest_rate", 5.0), 0.5) / 100 / 12
        home = principal * r / (1 - (1 + r) ** -(25 * 12))
    else:
        home = p[f"apt3_{h.area}"] if family else p[f"apt1_{h.area}"]

    lines = {
        "housing": home,
        "groceries": b["groceries"] * (h.adults + 0.6 * h.kids),
        "dining": b["dining"] * (h.adults + 0.4 * h.kids),
        "transport": b["transport"] * h.adults + h.cars * (p["car_price"] / 72 + p["gasoline"] * 70 + 120),
        "utilities": b["utilities"] * (1.5 if family else 1),
        "lifestyle": b["lifestyle"] * h.adults,
        "childcare": h.kids * p["pre_school"] * 0.5,  # ~half of kids in paid daycare
    }
    total = sum(lines.values())
    income = profile["salary"] * h.adults
    return {
        "inputs": asdict(h),
        "lines": {k: round(v) for k, v in lines.items()},
        "total": round(total),
        "range": [round(total * 0.88), round(total * 1.18)],
        "local_income": round(income),
        "income_share": round(total / income, 2) if income else None,
    }
