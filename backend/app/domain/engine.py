"""City data and model inference."""

from functools import lru_cache

import joblib
import numpy as np
import pandas as pd
from xgboost import DMatrix

from ..core.config import BACKEND_ROOT
from ..ml.features import CATEGORIES, FEATURE_LABELS, FEATURES, Normalizer, monthly_spend, raw_features
from ..ml.train import tier_for
from .text import slugify, split_city

PRICE_FIELDS = [
    "apt1_centre",
    "apt1_outside",
    "apt3_centre",
    "apt3_outside",
    "utilities",
    "avg_internet",
    "monthly_pass",
    "gasoline",
    "meal_inexpensive",
    "meal_midrange_2p",
    "cappuccino",
    "milk",
    "bread",
    "eggs",
    "chicken",
    "fitness_club",
    "cinema",
    "sqm_buy_centre",
    "sqm_buy_outside",
    "interest_rate",
    "pre_school",
    "avg_primary_school",
    "car_price",
]


class Engine:
    def __init__(self) -> None:
        self.df = pd.read_csv(BACKEND_ROOT / "data" / "cities.csv")
        bundle = joblib.load(BACKEND_ROOT / "artifacts" / "meridian.joblib")
        self.norm = Normalizer(**bundle["normalizer"])
        self.xgb = bundle["xgb"]
        self.clf = bundle["clf"]

        self.df["slug"] = self.df["City"].map(slugify)
        self.spend = monthly_spend(self.df)
        self.raw = raw_features(self.df)
        self.X = self.norm.transform(self.raw)
        self.base_scores = np.clip(self.xgb.predict(self.X), 0, 10)
        self.by_slug = {s: i for i, s in enumerate(self.df["slug"])}
        self._model = self.model_outputs(self.X)
        self._profiles = [self._build_profile(i) for i in range(len(self.df))]

    @property
    def names(self) -> list[str]:
        return list(self.df["City"])

    # ---- lookup -------------------------------------------------------

    def find(self, query: str) -> int | None:
        slug = slugify(query)
        if slug in self.by_slug:
            return self.by_slug[slug]
        short = slugify(query.split(",")[0])
        for s, i in self.by_slug.items():
            if s == short or s.startswith(short + "-"):
                return i
        return None

    def summary(self, i: int) -> dict:
        row = self.df.iloc[i]
        city, country = split_city(row["City"])
        score = float(self.base_scores[i])
        return {
            "name": row["City"],
            "slug": row["slug"],
            "city": city,
            "country": country,
            "score": round(score, 1),
            "tier": tier_for(score),
            "monthly": round(float(self.spend.iloc[i].sum())),
            "salary": round(float(row["salary"])),
        }

    def list_cities(self) -> list[dict]:
        return [self.summary(i) for i in range(len(self.df))]

    def reference(self, country: str | None = None) -> dict[str, list[float]]:
        """Observed values per estimate field, atlas-wide or for one country (for sanity checks)."""
        mask = (
            self.df["City"].str.split(",").str[-1].str.strip().str.lower() == country.lower()
            if country
            else slice(None)
        )
        spend, df = self.spend[mask], self.df[mask]
        ref = {c: spend[c].tolist() for c in CATEGORIES}
        ref["salary"] = df["salary"].tolist()
        ref["sqm_buy_centre"] = df["sqm_buy_centre"].tolist()
        return ref

    # ---- model --------------------------------------------------------

    def model_outputs(self, X: pd.DataFrame) -> list[dict]:
        """Score, tier probabilities and per-feature SHAP contributions for every row, in one batch."""
        scores = np.clip(self.xgb.predict(X), 0, 10)
        contribs = self.xgb.get_booster().predict(DMatrix(X), pred_contribs=True)
        probs = self.clf.predict_proba(X)
        features = X[FEATURES].to_numpy()
        out = []
        for score, row_contribs, row_probs, row_features in zip(scores, contribs, probs, features, strict=True):
            score = float(score)
            out.append(
                {
                    "score": score,
                    "tier": tier_for(score),
                    "tier_probabilities": {
                        c: round(float(p), 3) for c, p in zip(self.clf.classes_, row_probs, strict=True)
                    },
                    "baseline": round(float(row_contribs[-1]), 3),
                    "contributions": sorted(
                        (
                            {
                                "feature": f,
                                "label": FEATURE_LABELS[f],
                                "value": round(float(c), 3),
                                "index": round(float(x), 3),
                            }
                            for f, c, x in zip(FEATURES, row_contribs[:-1], row_features, strict=True)
                        ),
                        key=lambda d: -abs(d["value"]),
                    ),
                }
            )
        return out

    def infer(self, X: pd.DataFrame) -> dict:
        return self.model_outputs(X)[0]

    def profile(self, i: int) -> dict:
        """Static city profile, precomputed at startup (callers must not mutate it)."""
        return self._profiles[i]

    def _build_profile(self, i: int) -> dict:
        row = self.df.iloc[i]
        spend = self.spend.iloc[i]
        X = self.X.iloc[[i]]
        return {
            **{k: v for k, v in self.summary(i).items() if k not in ("score", "tier")},
            "source": "dataset",
            "breakdown": {c: round(float(spend[c])) for c in CATEGORIES},
            "rank": int((self.base_scores > self.base_scores[i]).sum()) + 1,
            "of": len(self.df),
            "prices": {k: round(float(row[k]), 2) for k in PRICE_FIELDS},
            "model": self._model[i],
            "purchasing_power": round(float(X["purchasing_power"].iloc[0]), 3),
        }

    def profile_from_estimate(self, name: str, est: dict) -> dict:
        """Score a city outside the dataset from AI-estimated monthly spend."""
        spend = {c: float(est[c]) for c in CATEGORIES}
        total = sum(spend.values())
        salary = float(est["salary"])
        sqm = float(est["sqm_buy_centre"])
        raw = pd.DataFrame(
            [
                {
                    "rent_index": spend["housing"],
                    "price_to_income": sqm * 70 / max(salary * 12, 1),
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
        model = self.infer(X)
        city, country = split_city(name)
        housing = spend["housing"]
        return {
            "name": name,
            "slug": slugify(name),
            "city": city,
            "country": country,
            "source": "estimated",
            "salary": round(salary),
            "monthly": round(total),
            "breakdown": {c: round(v) for c, v in spend.items()},
            "rank": int((self.base_scores > model["score"]).sum()) + 1,
            "of": len(self.df),
            "prices": {
                "apt1_centre": housing,
                "apt1_outside": housing * 0.75,
                "apt3_centre": housing * 1.9,
                "apt3_outside": housing * 1.45,
                "sqm_buy_centre": sqm,
                "sqm_buy_outside": sqm * 0.65,
                "interest_rate": 5.0,
                "pre_school": spend["groceries"] * 2,
                "avg_primary_school": housing * 10,
                "car_price": 25000,
                "gasoline": 1.4,
            },
            "model": model,
            "purchasing_power": round(float(X["purchasing_power"].iloc[0]), 3),
        }


@lru_cache
def get_engine() -> Engine:
    return Engine()
