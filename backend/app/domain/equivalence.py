"""What salary keeps the same life when moving between two cities."""

from . import household as hh
from .numbers import half_up


def salary_equivalent(origin: dict, destination: dict, inputs: hh.HouseholdInputs, salary: float) -> dict:
    """Translate a household's monthly take-home pay from `origin` to `destination`.

    Two readings, because "the same life" means different things:
    - same_lifestyle: keep the same money left over after costs (salary - origin + destination costs)
    - same_savings_rate: keep the same share of pay left over (salary x destination / origin costs)

    `salary` and all returned money are USD per month.
    """
    a = hh.estimate(origin, inputs)
    b = hh.estimate(destination, inputs)
    cost_a, cost_b = a["total"], b["total"]

    same_lifestyle = salary - cost_a + cost_b
    same_rate = salary * cost_b / cost_a if cost_a else None
    local_income = b["local_income"]

    return {
        "origin": {"name": origin["name"], "slug": origin["slug"], "household_total": cost_a},
        "destination": {"name": destination["name"], "slug": destination["slug"], "household_total": cost_b},
        "salary": half_up(salary),
        "leftover": half_up(salary - cost_a),
        "same_lifestyle": half_up(same_lifestyle),
        "same_savings_rate": half_up(same_rate) if same_rate is not None else None,
        "cost_ratio": half_up(cost_b / cost_a, 3) if cost_a else None,
        "destination_local_income": local_income,
        "vs_local_income": half_up(same_lifestyle / local_income, 2) if local_income else None,
        "lines": {k: {"origin": a["lines"][k], "destination": b["lines"][k]} for k in a["lines"]},
    }
