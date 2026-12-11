"""Train and export the order-time return probability model."""

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "processed" / "cleaned_returns.csv"
OUTPUT_PATH = BASE_DIR / "models" / "model_data.joblib"
SELECTED_C = 2.0
SELECTED_THRESHOLD = 0.44


def fit_order_model(
    df: pd.DataFrame,
    *,
    regularization_c: float = SELECTED_C,
    threshold: float = SELECTED_THRESHOLD,
) -> dict:
    # These events can occur after the order, when the prediction is already needed.
    X = df.drop(columns=["returned", "delayed_delivery", "total_support_contacts"])
    y = df["returned"].astype(int)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )

    binary_flags = ["fragile_item", "warranty_available", "wishlist_before_purchase"]
    categorical_features = [
        "product_category",
        "sub_category",
        "brand",
        "fulfillment_type",
        "payment_method",
    ]
    numeric_features = [
        column for column in X_train.columns if column not in binary_flags + categorical_features
    ]

    # Capture the training domain before imputing and scaling. Expose price in INR.
    input_ranges = {
        column: (float(X_train[column].min()), float(X_train[column].max()))
        for column in numeric_features if column != "log_price"
    }
    log_price = X_train["log_price"]
    input_ranges["price"] = tuple(round(float(np.expm1(value)), 2) for value in (
        log_price.min(), log_price.max()
    ))
    subcategories = {
        category: sorted(group["sub_category"].dropna().unique().tolist())
        for category, group in X_train.groupby("product_category")
    }

    all_numeric = numeric_features + binary_flags
    train_medians = X_train[all_numeric].median().to_dict()
    X_train = X_train.fillna(train_medians)
    X_test = X_test.fillna(train_medians)
    scaler = StandardScaler()
    X_train[numeric_features] = scaler.fit_transform(X_train[numeric_features])
    X_test[numeric_features] = scaler.transform(X_test[numeric_features])

    X_train = pd.get_dummies(X_train, columns=categorical_features, dtype=int)
    X_test = pd.get_dummies(X_test, columns=categorical_features, dtype=int).reindex(
        columns=X_train.columns, fill_value=0
    )
    model_columns = X_train.columns.tolist()

    # Fit on the observed class proportions because the app reports probabilities.
    model = LogisticRegression(C=regularization_c, max_iter=1000, random_state=42)
    model.fit(X_train, y_train)
    probabilities = model.predict_proba(X_test)[:, 1]
    predictions = probabilities >= threshold
    metrics = {
        "Accuracy": float(accuracy_score(y_test, predictions)),
        "Precision": float(precision_score(y_test, predictions, zero_division=0)),
        "Recall": float(recall_score(y_test, predictions, zero_division=0)),
        "F1": float(f1_score(y_test, predictions, zero_division=0)),
        "ROC AUC": float(roc_auc_score(y_test, probabilities)),
        "Brier": float(brier_score_loss(y_test, probabilities)),
        "Mean predicted probability": float(probabilities.mean()),
        "Observed return rate": float(y_test.mean()),
    }

    weights = pd.Series(np.abs(model.coef_[0]), index=model_columns).nlargest(20)
    return {
        "model": model,
        "model_name": "Logistic Regression",
        "scaler": scaler,
        "model_columns": model_columns,
        "numeric_features": numeric_features,
        "binary_flags": binary_flags,
        "categorical_features": categorical_features,
        "train_medians": train_medians,
        "metrics": metrics,
        "feature_importance": [
            {"feature": name, "importance": round(float(weight), 6)}
            for name, weight in weights.items()
        ],
        "threshold": threshold,
        "input_ranges": input_ranges,
        "subcategories": subcategories,
    }


def train_and_export():
    model_data = fit_order_model(pd.read_csv(DATA_PATH))
    print("Holdout metrics:", model_data["metrics"])
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model_data, OUTPUT_PATH)
    print(f"Saved the order-time model to {OUTPUT_PATH}")


if __name__ == "__main__":
    train_and_export()
