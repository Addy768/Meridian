"""Export real model output for the frontend's offline mock mode.

    python -m app.export_mock

Writes web/public/mock/{cities.json, model.json, city/<slug>.json}.
"""

import json
from pathlib import Path

from .core.config import BACKEND_ROOT as ROOT
from .domain.engine import get_engine

OUT = ROOT.parent / "web" / "public" / "mock"


def main() -> None:
    engine = get_engine()
    (OUT / "city").mkdir(parents=True, exist_ok=True)

    cities = engine.list_cities()
    (OUT / "cities.json").write_text(json.dumps(cities, separators=(",", ":")))
    (OUT / "model.json").write_text((ROOT / "artifacts" / "metrics.json").read_text())
    for i in range(len(engine.df)):
        profile = engine.profile(i)
        (OUT / "city" / f"{profile['slug']}.json").write_text(json.dumps(profile, separators=(",", ":")))

    print(f"Exported {len(cities)} cities to {OUT}")


if __name__ == "__main__":
    main()
