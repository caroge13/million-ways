"""M4: privacy-conscious, local-first inference API for the M1 synthetic classifier.

No storage, log of inputs, external services, or user identification.
Run at repo root with: python -m uvicorn api.main:app --reload --port 8000
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parents[1]
MODEL_FILE = ROOT / "models" / "m1_four_input_forest.joblib"
METADATA_FILE = ROOT / "models" / "m1_metadata.json"

app = FastAPI(title="Millionaire Blueprint · Synthetic Pattern API", version="0.4.0")


class ModelInputs(BaseModel):
    model_config = ConfigDict(extra="forbid")
    age: int = Field(ge=18, le=100)
    total_annual_income: float = Field(ge=0, le=2_000_000)
    savings_rate: float = Field(ge=-0.2, le=1.0)
    monthly_investment_amount: float = Field(ge=0, le=100_000)


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    baseline: ModelInputs
    scenario: ModelInputs


@lru_cache(maxsize=1)
def load_local_model():
    if not MODEL_FILE.is_file() or not METADATA_FILE.is_file():
        raise FileNotFoundError("Run `python scripts/export_m1_model.py` first.")
    # Only load the artifact our own training script generated. Never unpickle unknown models.
    model = joblib.load(MODEL_FILE)
    metadata = json.loads(METADATA_FILE.read_text(encoding="utf-8"))
    return model, metadata


def notices(values: ModelInputs, metadata: dict) -> list[str]:
    warnings: list[str] = []
    for feature, limits in metadata["feature_ranges"].items():
        value = getattr(values, feature)
        if value < limits["min"] or value > limits["max"]:
            name = feature.replace("_", " ")
            warnings.append(f"{name.title()} lies outside the model's synthetic training range.")
    if values.age < 35:
        warnings.append("Under-35 synthetic millionaires were scarce in the M1 test group; interpret this pattern score cautiously.")
    return warnings


@app.get("/api/health")
def health():
    try:
        _, metadata = load_local_model()
    except FileNotFoundError:
        return {"status": "model_missing", "message": "Run python scripts/export_m1_model.py"}
    return {"status": "ready", "model": metadata["artifact"], "synthetic": True}


@app.post("/api/analyze")
def analyze(request: AnalyzeRequest):
    try:
        model, metadata = load_local_model()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    records = [request.baseline.model_dump(), request.scenario.model_dump()]
    rows = pd.DataFrame(records, columns=metadata["features"])
    scores = model.predict_proba(rows)[:, 1]
    return {
        "baseline_score": round(float(scores[0]) * 100, 2),
        "scenario_score": round(float(scores[1]) * 100, 2),
        "delta_percentage_points": round(float(scores[1] - scores[0]) * 100, 2),
        "baseline_notices": notices(request.baseline, metadata),
        "scenario_notices": notices(request.scenario, metadata),
        "model": {
            "name": metadata["artifact"],
            "label": "Current millionaire status in synthetic profiles only",
            "validation": metadata["validation_metrics"],
            "global_importance": metadata["global_permutation_importance"],
        },
        "disclaimer": "NOT a real person's odds of becoming a millionaire. Scenario changes are associations in synthetic generated data; they are not causal effects or financial advice.",
    }
