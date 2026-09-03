"""The Meridian Index: the cost model blended with live signals."""

import numpy as np

from ..ml.train import tier_for

WEIGHTS = {"model": 0.70, "sentiment": 0.15, "weather": 0.10, "purchasing_power": 0.05}


def meridian_index(profile: dict, sentiment: float | None, comfort: float | None) -> dict:
    """index = 0.70·model + 0.15·sentiment + 0.10·weather + 0.05·purchasing power.

    Each live signal is expressed on the model's 0–10 scale as the model score
    nudged by that signal, so neutral conditions leave the score unchanged.
    """
    base = profile["model"]["score"]
    clip = lambda v: float(np.clip(v, 0, 10))
    components = {
        "model": base,
        "sentiment": clip(base - 3 * sentiment) if sentiment is not None else None,
        "weather": clip(base + 5 * (0.6 - comfort)) if comfort is not None else None,
        "purchasing_power": clip(base + 6 * (0.5 - profile["purchasing_power"])),
    }
    active = {k: v for k, v in components.items() if v is not None}
    total_w = sum(WEIGHTS[k] for k in active)
    score = sum(WEIGHTS[k] * v for k, v in active.items()) / total_w
    return {
        "score": round(score, 1),
        "tier": tier_for(score),
        "components": {
            k: {"weight": WEIGHTS[k], "value": round(v, 2) if v is not None else None} for k, v in components.items()
        },
    }
