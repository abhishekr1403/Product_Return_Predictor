"""
model.py — ModelService

Responsible for:
  1. Loading model_data.joblib exactly once at application startup.
  2. Validating inputs against the fitted model's domain and preprocessing them.
  3. Running inference and returning a structured result.

Preprocessing pipeline (mirrors the model exporter):
  a. Impute missing numeric fields using per-feature raw medians stored in
     model_data.joblib['train_medians'].
  b. Compute log_price = log1p(price) and scale with the saved StandardScaler.
  c. One-hot encode the 5 categorical columns and align the result to the
     saved model_columns list (unseen OHE columns are dropped; missing ones
     are filled with 0).
  d. Assemble the final DataFrame in model_columns order and call predict.
"""

from __future__ import annotations

import logging
import math
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from .config import settings
from .schemas import (
    FeatureImportanceItem,
    ModelInfoResponse,
    PredictionRequest,
    PredictionResponse,
)

logger = logging.getLogger(__name__)


class ModelInputError(ValueError):
    def __init__(self, field: str, message: str) -> None:
        super().__init__(message)
        self.field = field


def _confidence_band(prob: float, threshold: float) -> str:
    """Describe how far the score is from the decision threshold."""
    distance = abs(prob - threshold)
    if distance >= 0.30:
        return "High"
    if distance >= 0.10:
        return "Medium"
    return "Low"


class ModelService:
    """Singleton-style service wrapping the trained scikit-learn model."""

    def __init__(self) -> None:
        self._model: Any = None
        self._scaler: Any = None
        self._model_columns: list[str] = []
        self._numeric_features: list[str] = []
        self._binary_flags: list[str] = []
        self._categorical_features: list[str] = []
        self._train_medians: dict[str, float] = {}
        self._input_ranges: dict[str, tuple[float, float]] = {}
        self._subcategories: dict[str, list[str]] = {}
        self._metrics: dict[str, float] = {}
        self._feature_importance: list[dict] = []
        self._threshold: float = 0.5
        self._model_name: str = ""
        self._loaded: bool = False

    # ------------------------------------------------------------------
    # Lifecycle
    # ------------------------------------------------------------------

    def load(self, path: Path | None = None) -> None:
        """Load the joblib artifact into memory.  Called once at app startup."""
        model_path = path or settings.MODEL_PATH
        logger.info("Loading model from %s", model_path)

        data: dict = joblib.load(model_path)

        self._model = data["model"]
        self._scaler = data["scaler"]
        self._model_columns = data["model_columns"]
        self._numeric_features = data["numeric_features"]
        self._binary_flags = data["binary_flags"]
        self._categorical_features = data["categorical_features"]
        self._train_medians = data["train_medians"]
        self._input_ranges = data.get("input_ranges", {})
        self._subcategories = data.get("subcategories", {})
        self._metrics = data["metrics"]
        self._feature_importance = data["feature_importance"]
        self._threshold = data["threshold"]
        self._model_name = data["model_name"]
        self._loaded = True

        logger.info("Model '%s' loaded successfully (threshold=%.2f)", self._model_name, self._threshold)

    def unload(self) -> None:
        """Release model from memory on app shutdown."""
        self._model = None
        self._loaded = False
        logger.info("Model unloaded")

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    # ------------------------------------------------------------------
    # Preprocessing
    # ------------------------------------------------------------------

    def _preprocess(self, request: PredictionRequest) -> pd.DataFrame:
        """Transform inputs into the saved model's feature columns."""
        raw = request.model_dump(mode="json")

        for field, (minimum, maximum) in self._input_ranges.items():
            value = raw.get(field)
            if value is not None and not minimum <= value <= maximum:
                raise ModelInputError(
                    field, f"The model supports values from {minimum:g} to {maximum:g}."
                )
        subcategories = self._subcategories.get(raw["product_category"])
        if subcategories is not None and raw["sub_category"] not in subcategories:
            raise ModelInputError("sub_category", "Choose a sub-category for the selected category.")

        # ---- 1. Numeric block -----------------------------------------
        # log_price replaces price in the feature space.
        log_price = math.log1p(raw["price"])

        # Omitted numeric fields are imputed with their raw training median,
        # then the numeric row is transformed with the fitted scaler.
        full_numeric_raw: dict[str, float] = {}
        for feat in self._numeric_features:
            if feat == "log_price":
                full_numeric_raw[feat] = log_price
            else:
                val = raw.get(feat)
                full_numeric_raw[feat] = (
                    float(val)
                    if val is not None
                    else float(self._train_medians.get(feat, 0.0))
                )

        # Use the exact feature order the scaler was fitted on.
        scale_df = pd.DataFrame([full_numeric_raw], columns=self._scaler.feature_names_in_)
        scaled_vals = self._scaler.transform(scale_df)[0]
        numeric_row: dict[str, float] = {
            col: float(val)
            for col, val in zip(self._scaler.feature_names_in_, scaled_vals)
        }

        # ---- 2. Binary flags ------------------------------------------
        binary_row: dict[str, int] = {
            flag: int(raw.get(flag, False)) for flag in self._binary_flags
        }

        # ---- 3. One-hot encoding for categoricals ---------------------
        cat_values = {
            feat: raw.get(feat) for feat in self._categorical_features
        }
        cat_df = pd.DataFrame([cat_values])
        ohe_df = pd.get_dummies(cat_df, columns=self._categorical_features)

        # ---- 4. Assemble and align ------------------------------------
        combined = {**numeric_row, **binary_row}
        for col in ohe_df.columns:
            combined[col] = int(ohe_df[col].iloc[0])

        result_df = pd.DataFrame([combined])

        # Add any missing model columns as 0 (unseen OHE combinations).
        for col in self._model_columns:
            if col not in result_df.columns:
                result_df[col] = 0

        # Drop any extra columns not in model_columns.
        result_df = result_df[self._model_columns]

        return result_df

    # ------------------------------------------------------------------
    # Inference
    # ------------------------------------------------------------------

    def predict(self, request: PredictionRequest) -> PredictionResponse:
        """Run the full preprocessing + inference pipeline."""
        if not self._loaded:
            raise RuntimeError("Model is not loaded. Call load() first.")

        feature_df = self._preprocess(request)

        # predict_proba returns [[p_class0, p_class1]]
        proba = self._model.predict_proba(feature_df)[0]
        return_prob = float(proba[1])
        will_return = return_prob >= self._threshold

        return PredictionResponse(
            will_return=will_return,
            return_probability=return_prob,
            confidence=_confidence_band(return_prob, self._threshold),
            threshold_used=self._threshold,
            model_name=self._model_name,
        )

    # ------------------------------------------------------------------
    # Metadata
    # ------------------------------------------------------------------

    def get_info(self) -> ModelInfoResponse:
        """Return model metadata for the /model/info endpoint."""
        if not self._loaded:
            raise RuntimeError("Model is not loaded.")

        return ModelInfoResponse(
            model_name=self._model_name,
            accuracy=round(self._metrics.get("Accuracy", 0.0), 4),
            precision=round(self._metrics.get("Precision", 0.0), 4),
            recall=round(self._metrics.get("Recall", 0.0), 4),
            f1=round(self._metrics.get("F1", 0.0), 4),
            threshold=self._threshold,
            input_ranges=self._input_ranges,
            subcategories=self._subcategories,
            top_features=[
                FeatureImportanceItem(**item) for item in self._feature_importance
            ],
        )


# Module-level singleton — shared across the entire application.
model_service = ModelService()
