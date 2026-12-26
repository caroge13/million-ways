"""Reproduce the selected M1 random-forest pipeline and export it for the M4 API.

Run at the repository root: python scripts/export_m1_model.py

The deployment artifact is *locally generated from your Kaggle sample* and is ignored
by Git. Do not load untrusted .joblib files; pickle-based loading can run code.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.metrics import accuracy_score, brier_score_loss, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data" / "raw"
OUTPUT_DIR = ROOT / "models"
FEATURES = ["age", "total_annual_income", "savings_rate", "monthly_investment_amount"]
TARGET = "millionaire_status"


def find_sample() -> Path:
    for candidate in ["sample_10k_rows.csv", "sample_10k_rows(1).csv"]:
        path = DATA_DIR / candidate
        if path.exists():
            return path
    raise FileNotFoundError(
        "Could not find sample_10k_rows.csv or sample_10k_rows(1).csv in data/raw/. "
        "Download the original sample from the Kaggle dataset first."
    )


def main() -> None:
    sample_path = find_sample()
    df = pd.read_csv(sample_path)
    X = df[FEATURES].copy()
    y = df[TARGET].astype(int)

    # Exactly the same 60% train / 20% validation / 20% test splits as M1.
    X_build, X_test, y_build, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )
    X_train, X_val, y_train, y_val = train_test_split(
        X_build, y_build, test_size=0.25, stratify=y_build, random_state=42
    )

    pipeline = Pipeline([
        ("prepare", ColumnTransformer([
            ("num", Pipeline([("impute", SimpleImputer(strategy="median"))]), FEATURES)
        ], remainder="drop")),
        ("classifier", RandomForestClassifier(
            n_estimators=120, max_depth=9, min_samples_leaf=8,
            n_jobs=-1, random_state=42
        )),
    ])
    pipeline.fit(X_train, y_train)

    def metrics(X_data: pd.DataFrame, labels: pd.Series) -> dict[str, float]:
        probabilities = pipeline.predict_proba(X_data[FEATURES])[:, 1]
        return {
            "accuracy": round(float(accuracy_score(labels, probabilities >= 0.5)), 5),
            "roc_auc": round(float(roc_auc_score(labels, probabilities)), 5),
            "brier": round(float(brier_score_loss(labels, probabilities)), 5),
        }

    # Recompute global model reliance using validation data only, as in M1.
    importance = permutation_importance(
        pipeline, X_val[FEATURES], y_val,
        scoring="neg_brier_score", n_repeats=5, random_state=42, n_jobs=1,
    )
    global_importance = sorted(
        [{"feature": feature, "brier_increase": round(float(importance.importances_mean[i]), 5)}
         for i, feature in enumerate(FEATURES)],
        key=lambda row: row["brier_increase"], reverse=True,
    )
    feature_ranges = {
        feature: {
            "min": round(float(X_train[feature].min()), 5),
            "max": round(float(X_train[feature].max()), 5),
        }
        for feature in FEATURES
    }
    metadata = {
        "artifact": "m1-four-input-forest-v1",
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "dataset": "Kaggle Millionaire Habits Dataset — 10k synthetic sample",
        "label": "Current synthetic millionaire_status (net worth >= $1,000,000)",
        "not_a_future_forecast": True,
        "features": FEATURES,
        "n_rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "validation_rows": int(len(X_val)),
        "test_rows": int(len(X_test)),
        "train_millionaire_rate": round(float(y_train.mean()), 5),
        "validation_metrics": metrics(X_val, y_val),
        "test_metrics": metrics(X_test, y_test),
        "feature_ranges": feature_ranges,
        "global_permutation_importance": global_importance,
        "sklearn_version": sklearn.__version__,
    }
    OUTPUT_DIR.mkdir(exist_ok=True)
    joblib.dump(pipeline, OUTPUT_DIR / "m1_four_input_forest.joblib")
    (OUTPUT_DIR / "m1_metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print("Exported locally generated model + metadata to models/.")
    print("Validation metrics:", metadata["validation_metrics"])
    print("Held-out test metrics:", metadata["test_metrics"])
    print("Model relies most on:", global_importance[0]["feature"])
    print("Note: percentages describe an artificial dataset, never real future odds.")


if __name__ == "__main__":
    main()
