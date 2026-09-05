"""Export real model output for the frontend's offline mock mode.

    python -m app.export_mock

Writes web/public/mock/{cities.json, model.json, profiles.json, city/<slug>.json}.
"""

import json

from .core.config import BACKEND_ROOT as ROOT
from .domain.engine import get_engine

OUT = ROOT.parent / "web" / "public" / "mock"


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

    print(f"Exported {len(cities)} cities to {OUT}")


if __name__ == "__main__":
    main()
