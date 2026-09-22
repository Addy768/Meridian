"""Finding cities: filtering, look-alikes and budget-fit search."""

import numpy as np

from ..ml.features import FEATURES
from . import household as hh
from .engine import Engine
from .numbers import half_up


def filter_cities(
    engine: Engine,
    q: str | None = None,
    tier: str | None = None,
    country: str | None = None,
    max_monthly: int | None = None,
    sort: str = "score",
    order: str = "desc",
) -> list[dict]:
    rows = engine.list_cities()
    if q:
        needle = q.lower()
        rows = [r for r in rows if needle in r["name"].lower()]
    if tier:
        rows = [r for r in rows if r["tier"] == tier]
    if country:
        rows = [r for r in rows if r["country"].lower() == country.lower()]
    if max_monthly:
        rows = [r for r in rows if r["monthly"] <= max_monthly]

    keys = {
        "score": lambda r: r["score"],
        "monthly": lambda r: r["monthly"],
        "salary": lambda r: r["salary"],
        "power": lambda r: r["salary"] / r["monthly"],
        "name": lambda r: r["city"].lower(),
    }
    return sorted(rows, key=keys[sort], reverse=order == "desc")


def similar(engine: Engine, i: int, k: int = 5, cheaper: bool = False) -> list[dict]:
    """Nearest neighbours in the model's normalised feature space (cost *profile*, not just level)."""
    X = engine.X[FEATURES].to_numpy()
    dist = np.linalg.norm(X - X[i], axis=1)
    order = np.argsort(dist)
    out = []
    for j in order:
        if j == i:
            continue
        if cheaper and engine.base_scores[j] >= engine.base_scores[i]:
            continue
        # similarity in [0, 1]: 1 = identical profile; sqrt(n_features) is the max possible distance
        out.append({**engine.summary(int(j)), "similarity": half_up(float(1 - dist[j] / np.sqrt(len(FEATURES))), 3)})
        if len(out) == k:
            break
    return out


def budget_fit(
    engine: Engine, inputs: hh.HouseholdInputs, budget: float | None, income: float | None, limit: int = 20
) -> list[dict]:
    """Cities where this household's estimated budget fits.

    With a monthly `budget`: total ≤ budget, ranked by remaining headroom.
    With an `income` instead: total ≤ 70% of it (a common affordability rule), ranked by savings rate.
    Without either: rank by share of local pay (lowest first).
    """
    results = []
    for i in range(len(engine.df)):
        est = hh.estimate(engine.profile(i), inputs)
        row = {**engine.summary(i), "household_total": est["total"], "income_share": est["income_share"]}
        if budget is not None:
            if est["total"] > budget:
                continue
            row["headroom"] = half_up(budget - est["total"])
        elif income is not None:
            if est["total"] > income * 0.7:
                continue
            row["savings_rate"] = half_up(1 - est["total"] / income, 3)
        results.append(row)

    if budget is not None:
        results.sort(key=lambda r: -r["headroom"])
    elif income is not None:
        results.sort(key=lambda r: -r["savings_rate"])
    else:
        results.sort(key=lambda r: r["income_share"] if r["income_share"] is not None else 99)
    return results[:limit]


def countries(engine: Engine) -> list[dict]:
    """Per-country medians across charted cities, priciest first."""
    by_country: dict[str, list[dict]] = {}
    for row in engine.list_cities():
        by_country.setdefault(row["country"], []).append(row)

    out = []
    for country, rows in by_country.items():
        rows.sort(key=lambda r: r["score"])
        out.append(
            {
                "country": country,
                "cities": len(rows),
                "median_score": half_up(float(np.median([r["score"] for r in rows])), 1),
                "median_monthly": half_up(float(np.median([r["monthly"] for r in rows]))),
                "median_salary": half_up(float(np.median([r["salary"] for r in rows]))),
                "cheapest": rows[0]["slug"],
                "priciest": rows[-1]["slug"],
            }
        )
    return sorted(out, key=lambda c: -c["median_score"])
