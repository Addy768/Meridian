"""Meridian Index engine: city data, model inference, ensemble and household estimates."""

import re
import unicodedata
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from xgboost import DMatrix

from .ml.features import CATEGORIES, FEATURE_LABELS, FEATURES, Normalizer, monthly_spend, raw_features
from .ml.train import tier_for

ROOT = Path(__file__).resolve().parents[1]

WEIGHTS = {"model": 0.70, "sentiment": 0.15, "weather": 0.10, "purchasing_power": 0.05}


def slugify(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-")


class Engine:
    def __init__(self) -> None:
        self.df = pd.read_csv(ROOT / "data" / "cities.csv")
        bundle = joblib.load(ROOT / "artifacts" / "meridian.joblib")
        self.norm = Normalizer(**bundle["normalizer"])
        self.xgb = bundle["xgb"]
        self.clf = bundle["clf"]

        self.df["slug"] = self.df["City"].map(slugify)
        self.spend = monthly_spend(self.df)
        self.raw = raw_features(self.df)
        self.X = self.norm.transform(self.raw)
        self.base_scores = np.clip(self.xgb.predict(self.X), 0, 10)
        self.by_slug = {s: i for i, s in enumerate(self.df["slug"])}

    # ---- lookup -------------------------------------------------------

    def find(self, query: str) -> int | None:
        slug = slugify(query)
        if slug in self.by_slug:
            return self.by_slug[slug]
        short = slugify(query.split(",")[0])
        for s, i in self.by_slug.items():
            if s.startswith(short + "-") or s == short:
                return i
        return None

    def list_cities(self) -> list[dict]:
        rows = []
        for i, row in self.df.iterrows():
            name = row["City"]
            parts = [p.strip() for p in name.split(",")]
            score = float(self.base_scores[i])
            rows.append(
                {
                    "name": name,
                    "slug": row["slug"],
                    "city": parts[0],
                    "country": parts[-1],
                    "score": round(score, 1),
                    "tier": tier_for(score),
                    "monthly": round(float(self.spend.iloc[i].sum())),
                    "salary": round(float(row["salary"])),
                }
            )
        return rows

    # ---- model --------------------------------------------------------

    def _infer(self, X: pd.DataFrame) -> dict:
        score = float(np.clip(self.xgb.predict(X)[0], 0, 10))
        contribs = self.xgb.get_booster().predict(DMatrix(X), pred_contribs=True)[0]
        probs = self.clf.predict_proba(X)[0]
        return {
            "score": score,
            "tier": tier_for(score),
            "tier_probabilities": {c: round(float(p), 3) for c, p in zip(self.clf.classes_, probs)},
            "baseline": round(float(contribs[-1]), 3),
            "contributions": sorted(
                (
                    {"feature": f, "label": FEATURE_LABELS[f], "value": round(float(c), 3), "index": round(float(X[f].iloc[0]), 3)}
                    for f, c in zip(FEATURES, contribs[:-1])
                ),
                key=lambda d: -abs(d["value"]),
            ),
        }

    def profile(self, i: int) -> dict:
        row = self.df.iloc[i]
        spend = self.spend.iloc[i]
        X = self.X.iloc[[i]]
        name = row["City"]
        parts = [p.strip() for p in name.split(",")]
        return {
            "name": name,
            "slug": row["slug"],
            "city": parts[0],
            "country": parts[-1],
            "source": "dataset",
            "salary": round(float(row["salary"])),
            "breakdown": {c: round(float(spend[c])) for c in CATEGORIES},
            "monthly": round(float(spend.sum())),
            "rank": int((self.base_scores > self.base_scores[i]).sum()) + 1,
            "of": len(self.df),
            "prices": {
                k: round(float(row[k]), 2)
                for k in [
                    "apt1_centre", "apt1_outside", "apt3_centre", "apt3_outside", "utilities", "avg_internet",
                    "monthly_pass", "gasoline", "meal_inexpensive", "meal_midrange_2p", "cappuccino",
                    "milk", "bread", "eggs", "chicken", "fitness_club", "cinema",
                    "sqm_buy_centre", "sqm_buy_outside", "interest_rate", "pre_school", "avg_primary_school", "car_price",
                ]
            },
            "model": self._infer(X),
            "purchasing_power": round(float(X["purchasing_power"].iloc[0]), 3),
        }

    def profile_from_estimate(self, name: str, est: dict) -> dict:
        """Score a city outside the dataset from Gemini-estimated monthly spend."""
        spend = {c: float(est[c]) for c in CATEGORIES}
        total = sum(spend.values())
        salary = float(est["salary"])
        raw = pd.DataFrame(
            [
                {
                    "rent_index": spend["housing"],
                    "price_to_income": float(est["sqm_buy_centre"]) * 70 / max(salary * 12, 1),
                    "grocery_index": spend["groceries"],
                    "restaurant_index": spend["dining"],
                    "transport_index": spend["transport"],
                    "utilities_index": spend["utilities"],
                    "lifestyle_index": spend["lifestyle"],
                    "purchasing_power": salary / max(total, 1),
                }
            ]
        )
        X = self.norm.transform(raw)
        model = self._infer(X)
        parts = [p.strip() for p in name.split(",")]
        return {
            "name": name,
            "slug": slugify(name),
            "city": parts[0],
            "country": parts[-1] if len(parts) > 1 else "",
            "source": "estimated",
            "salary": round(salary),
            "breakdown": {c: round(v) for c, v in spend.items()},
            "monthly": round(total),
            "rank": int((self.base_scores > model["score"]).sum()) + 1,
            "of": len(self.df),
            "prices": {
                "apt1_centre": spend["housing"], "apt1_outside": spend["housing"] * 0.75,
                "apt3_centre": spend["housing"] * 1.9, "apt3_outside": spend["housing"] * 1.45,
                "sqm_buy_centre": float(est["sqm_buy_centre"]),
                "sqm_buy_outside": float(est["sqm_buy_centre"]) * 0.65, "interest_rate": 5.0,
                "pre_school": spend["groceries"] * 2, "avg_primary_school": spend["housing"] * 10,
                "car_price": 25000, "gasoline": 1.4,
            },
            "model": model,
            "purchasing_power": round(float(X["purchasing_power"].iloc[0]), 3),
        }

    # ---- ensemble -----------------------------------------------------

    @staticmethod
    def meridian_index(profile: dict, sentiment: float | None, comfort: float | None) -> dict:
        """Index = 0.70·model + 0.15·sentiment + 0.10·weather + 0.05·purchasing power.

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

    # ---- household ----------------------------------------------------

    @staticmethod
    def household(profile: dict, adults: int = 1, kids: int = 0, cars: int = 0, housing: str = "rent", area: str = "centre") -> dict:
        p = profile["prices"]
        b = profile["breakdown"]
        family = adults > 1 or kids > 0
        loc = "centre" if area == "centre" else "outside"

        if housing == "buy":
            sqm = 90 if family else 55
            principal = p[f"sqm_buy_{loc}"] * sqm * 0.8  # 20% down
            r = max(p.get("interest_rate", 5.0), 0.5) / 100 / 12
            n = 25 * 12
            home = principal * r / (1 - (1 + r) ** -n)
        else:
            home = p[f"apt3_{loc}"] if family else p[f"apt1_{loc}"]

        people = adults + 0.6 * kids
        groceries = b["groceries"] * people
        dining = b["dining"] * (adults + 0.4 * kids)
        transport = b["transport"] * adults
        utilities = b["utilities"] * (1.5 if family else 1)
        lifestyle = b["lifestyle"] * adults
        childcare = kids * p["pre_school"] * 0.5  # assumes ~half of kids in paid daycare, rest in public school
        car = cars * (p["car_price"] / 72 + p["gasoline"] * 70 + 120)

        lines = {
            "housing": home,
            "groceries": groceries,
            "dining": dining,
            "transport": transport + car,
            "utilities": utilities,
            "lifestyle": lifestyle,
            "childcare": childcare,
        }
        total = sum(lines.values())
        income = profile["salary"] * adults
        return {
            "inputs": {"adults": adults, "kids": kids, "cars": cars, "housing": housing, "area": area},
            "lines": {k: round(v) for k, v in lines.items()},
            "total": round(total),
            "range": [round(total * 0.88), round(total * 1.18)],
            "local_income": round(income),
            "income_share": round(total / income, 2) if income else None,
        }


@lru_cache
def get_engine() -> Engine:
    return Engine()
