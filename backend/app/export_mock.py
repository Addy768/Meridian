"""Export real model output for the frontend's offline mock mode.

    python -m app.export_mock

Writes web/public/mock/{cities.json, model.json, profiles.json, city/<slug>.json}.
"""

import json

from .core.config import BACKEND_ROOT as ROOT
from .domain.engine import get_engine

OUT = ROOT.parent / "web" / "public" / "mock"


PARITY_CASES = [
    {"adults": 1},
    {"adults": 2, "kids": 2, "cars": 1},
    {"adults": 2, "kids": 1, "housing": "buy", "area": "outside"},
    {
        "adults": 2,
        "kids": 3,
        "young_kids": 1,
        "earners": 1,
        "housing": "buy",
        "down_payment": 0.35,
        "mortgage_years": 30,
    },
]
PARITY_CITIES = ["toronto-canada", "berlin-germany", "delhi-india", "lisbon-portugal"]


def write_parity_fixture(engine) -> None:
    """Backend answers the web's mock maths must reproduce exactly (checked by vitest)."""
    from .domain import discovery
    from .domain import household as hh
    from .domain.equivalence import salary_equivalent

    profiles = {slug: engine.profile(engine.by_slug[slug]) for slug in PARITY_CITIES}
    cases = []
    for slug, profile in profiles.items():
        for inputs in PARITY_CASES:
            cases.append(
                {
                    "kind": "household",
                    "city": slug,
                    "inputs": inputs,
                    "expected": hh.estimate(profile, hh.HouseholdInputs(**inputs)),
                }
            )
    for slug in PARITY_CITIES:
        i = engine.by_slug[slug]
        for cheaper in (False, True):
            got = discovery.similar(engine, i, 5, cheaper)
            cases.append({"kind": "similar", "city": slug, "cheaper": cheaper, "expected": [c["slug"] for c in got]})
    for inputs in PARITY_CASES[:2]:
        h = hh.HouseholdInputs(**inputs)
        cases.append(
            {
                "kind": "discover",
                "inputs": inputs,
                "budget": 2500,
                "expected": [r["slug"] for r in discovery.budget_fit(engine, h, 2500, None, 10)],
            }
        )
        cases.append(
            {
                "kind": "discover",
                "inputs": inputs,
                "income": 3000,
                "expected": [r["slug"] for r in discovery.budget_fit(engine, h, None, 3000, 10)],
            }
        )
    a, b = profiles["toronto-canada"], profiles["lisbon-portugal"]
    for inputs in PARITY_CASES:
        cases.append(
            {
                "kind": "equivalent",
                "from": a["slug"],
                "to": b["slug"],
                "inputs": inputs,
                "salary": 5000,
                "expected": salary_equivalent(a, b, hh.HouseholdInputs(**inputs), 5000),
            }
        )
    path = ROOT.parent / "web" / "src" / "lib" / "__fixtures__" / "parity.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(cases, indent=1))


def main() -> None:
    engine = get_engine()
    (OUT / "city").mkdir(parents=True, exist_ok=True)

    cities = engine.list_cities()
    (OUT / "cities.json").write_text(json.dumps(cities, separators=(",", ":")))
    (OUT / "model.json").write_text((ROOT / "artifacts" / "metrics.json").read_text())
    profiles = [engine.profile(i) for i in range(len(engine.df))]
    for profile in profiles:
        (OUT / "city" / f"{profile['slug']}.json").write_text(json.dumps(profile, separators=(",", ":")))
    # One bundle for whole-atlas features (discover, similar) in mock mode
    (OUT / "profiles.json").write_text(json.dumps(profiles, separators=(",", ":")))

    write_parity_fixture(engine)
    print(f"Exported {len(cities)} cities to {OUT}")


if __name__ == "__main__":
    main()
