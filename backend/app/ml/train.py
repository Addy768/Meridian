"""Train the Meridian Index models.

    python -m app.ml.train

Produces artifacts/meridian.joblib and artifacts/metrics.json.
"""

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from xgboost import XGBRegressor

from .features import FEATURES, Normalizer, monthly_spend, raw_features

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "cities.csv"
OUT = ROOT / "artifacts"

TIERS = ["Low", "Medium", "High"]


def tier_for(score: float) -> str:
    if score < 4:
        return "Low"
    if score < 7.5:
        return "Medium"
    return "High"


def build_target(df: pd.DataFrame) -> pd.Series:
    """0–10 affordability pressure: absolute cost blended with cost burden vs. local pay."""
    total = monthly_spend(df).sum(axis=1)
    burden = total / df["salary"].clip(lower=1)
    blended = 0.65 * total.rank(pct=True) + 0.35 * burden.rank(pct=True)
    return (blended.rank(pct=True) * 10).round(3)


def main() -> None:
    df = pd.read_csv(DATA)
    X_raw = raw_features(df)
    y = build_target(df)
    tiers = y.map(tier_for)

    norm = Normalizer().fit(X_raw)
    X = norm.transform(X_raw)

    X_tr, X_te, y_tr, y_te, t_tr, t_te = train_test_split(X, y, tiers, test_size=0.25, random_state=42, stratify=tiers)

    xgb = XGBRegressor(
        n_estimators=400,
        max_depth=3,
        learning_rate=0.05,
        subsample=0.9,
        colsample_bytree=0.9,
        random_state=42,
    )
    xgb.fit(X_tr, y_tr)
    pred = np.clip(xgb.predict(X_te), 0, 10)

    clf = LogisticRegression(max_iter=2000, C=4.0)
    clf.fit(X_tr, t_tr)
    report = classification_report(t_te, clf.predict(X_te), labels=TIERS, output_dict=True)

    importance = dict(zip(FEATURES, map(float, xgb.feature_importances_), strict=False))

    metrics = {
        "rows": len(df),
        "regressor": {"mae": float(mean_absolute_error(y_te, pred)), "r2": float(r2_score(y_te, pred))},
        "classifier": {
            "accuracy": report["accuracy"],
            "per_class": {t: {k: round(v, 3) for k, v in report[t].items()} for t in TIERS},
        },
        "feature_importance": dict(sorted(importance.items(), key=lambda kv: -kv[1])),
    }

    # Refit on everything for serving
    xgb.fit(X, y)
    clf.fit(X, tiers)

    OUT.mkdir(exist_ok=True)
    joblib.dump({"normalizer": norm.to_dict(), "xgb": xgb, "clf": clf}, OUT / "meridian.joblib")
    (OUT / "metrics.json").write_text(json.dumps(metrics, indent=2))
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
