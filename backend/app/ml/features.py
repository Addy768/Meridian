"""Feature engineering shared by training and inference.

Raw Numbeo-style prices (USD) are rolled up into monthly spend per
category for a single adult, then turned into the model's feature set.
"""

import numpy as np
import pandas as pd

CATEGORIES = ["housing", "groceries", "dining", "transport", "utilities", "lifestyle"]

FEATURES = [
    "rent_index",
    "price_to_income",
    "grocery_index",
    "restaurant_index",
    "transport_index",
    "utilities_index",
    "lifestyle_index",
    "purchasing_power",
]

FEATURE_LABELS = {
    "rent_index": "Rent",
    "price_to_income": "Price-to-income",
    "grocery_index": "Groceries",
    "restaurant_index": "Dining out",
    "transport_index": "Transit",
    "utilities_index": "Utilities & internet",
    "lifestyle_index": "Lifestyle",
    "purchasing_power": "Purchasing power",
}

# Monthly quantities for one adult
GROCERY_BASKET = {
    "milk": 8,
    "bread": 8,
    "eggs": 2,
    "cheese": 1,
    "chicken": 3,
    "beef": 1,
    "apples": 2,
    "bananas": 2,
    "oranges": 1,
    "tomatoes": 2,
    "potatoes": 2,
    "onions": 1,
    "lettuce": 3,
    "rice": 2,
    "water_large": 8,
}


def monthly_spend(df: pd.DataFrame) -> pd.DataFrame:
    """Estimated monthly USD spend per category for a single adult."""
    groceries = sum(df[item] * qty for item, qty in GROCERY_BASKET.items())
    return pd.DataFrame(
        {
            "housing": 0.6 * df["apt1_centre"] + 0.4 * df["apt1_outside"],
            "groceries": groceries,
            "dining": df["meal_inexpensive"] * 6 + df["meal_midrange_2p"] + df["cappuccino"] * 8,
            "transport": df["monthly_pass"] + df["taxi_start"] * 2 + df["taxi_1km"] * 10,
            "utilities": df["utilities"] + df["avg_internet"] + df["mobile_minute"] * 100,
            "lifestyle": df["fitness_club"] + df["cinema"] * 2 + (df["jeans"] + df["nike_shoes"]) / 4,
        },
        index=df.index,
    )


def raw_features(df: pd.DataFrame) -> pd.DataFrame:
    spend = monthly_spend(df)
    total = spend.sum(axis=1)
    return pd.DataFrame(
        {
            "rent_index": spend["housing"],
            "price_to_income": (df["sqm_buy_centre"] * 70) / (df["salary"] * 12).clip(lower=1),
            "grocery_index": spend["groceries"],
            "restaurant_index": spend["dining"],
            "transport_index": spend["transport"],
            "utilities_index": spend["utilities"],
            "lifestyle_index": spend["lifestyle"],
            "purchasing_power": df["salary"] / total.clip(lower=1),
        },
        index=df.index,
    )[FEATURES]


class Normalizer:
    """Log + min-max scaling to 0–1 so features read like indices."""

    def __init__(self, lo: dict | None = None, hi: dict | None = None):
        self.lo, self.hi = lo or {}, hi or {}

    def fit(self, X: pd.DataFrame) -> "Normalizer":
        logged = np.log1p(X)
        self.lo = logged.min().to_dict()
        self.hi = logged.max().to_dict()
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        logged = np.log1p(X[FEATURES])
        out = pd.DataFrame(index=X.index)
        for f in FEATURES:
            span = (self.hi[f] - self.lo[f]) or 1.0
            out[f] = ((logged[f] - self.lo[f]) / span).clip(0, 1)
        return out

    def to_dict(self) -> dict:
        return {"lo": self.lo, "hi": self.hi}
