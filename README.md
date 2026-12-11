# Product Return Predictor

Product Return Predictor estimates the likelihood that an e-commerce order will be returned. A React and Vite interface sends order details to a FastAPI backend, which serves a trained scikit-learn logistic regression model.

The prediction is made at order time. Delivery delays and support contacts are excluded from model training. Use historical rates as they were known when the order was placed. Rates are entered as fractions, for example `0.12` for 12%.

## Repository layout

| Path | Contents |
| --- | --- |
| `backend/` | FastAPI routes, request schemas, inference code, and locked Python dependencies |
| `frontend/` | React application and locked Node dependencies |
| `data/raw/` | Input CSV for the modeling notebook |
| `data/processed/` | Cleaned and engineered dataset used by the training script |
| `notebooks/` | Exploration, feature engineering, model comparison, and evaluation |
| `scripts/train_and_export.py` | Trains the app model from the processed dataset and exports it |
| `models/model_data.joblib` | Saved model and preprocessing metadata used by FastAPI |

## Run locally

Use Python 3.12 with uv, and Node.js 22.12 or newer on a supported release line. Open two terminals at the repository root.

Start the backend in the first terminal.

```bat
cd backend
uv sync --locked
uv run --locked uvicorn backend.main:app --reload
```

Start the frontend in the second terminal.

```bat
cd frontend
npm ci
npm run dev
```

Open the Vite URL printed in the terminal. The frontend uses `http://localhost:8000` by default. To use a different API address, set `VITE_API_BASE_URL` in `frontend/.env` and restart Vite.

The backend loads `models/model_data.joblib` by default.

## Deploy from the repository

- For the backend, deploy the full checkout so `backend/` and `models/` remain siblings. Run `uv sync --locked` from `backend/` and start `uv run --locked uvicorn backend.main:app --host 0.0.0.0 --port 8000`, using the port assigned by your host. Set `ALLOWED_ORIGINS` to a JSON array containing the deployed frontend origin.
- For the frontend, run `npm ci` and `npm run build` from `frontend/`. Set `VITE_API_BASE_URL` to the deployed API URL before the build and publish `frontend/dist/`.
- Keep the lockfiles, environment examples, and saved app model in Git. The datasets and notebooks are included so you can reproduce the training and evaluation from a checkout.

## Check the API

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | Verify the API started and loaded its model |
| `GET /model/info` | View model metadata and evaluation metrics |
| `POST /predict` | Submit order details and get a return probability and predicted class |
| `GET /docs` | Try the API from the interactive documentation |

The form shows the numeric ranges observed in training. The API returns a field-specific validation error for values outside those ranges or for mismatched categories and sub-categories. Blank optional numeric fields use training medians. The returned verdict uses the model's decision threshold, and the Low, Medium, and High risk bands describe the probability.

On the 2,400-order holdout, the tuned model achieved 83.54% accuracy, 72.88% return precision, 72.98% return recall, and 72.93% F1 for the return class. The previous model scored 83.75% accuracy, 76.12% precision, 67.76% recall, and 71.70% F1 on the same orders. The 44% decision threshold caught 38 additional returns and flagged 43 additional non-returns.

## Train the app model

From the repository root, run the command below. It reads `data/processed/cleaned_returns.csv` and replaces `models/model_data.joblib` with the newly trained model. Restart the API afterward so it loads the new artifact.

```bat
uv run --project backend --locked python scripts/train_and_export.py
```

## Explore and compare models

To launch the notebook with its additional dependencies, run this from the repository root.

```bat
uv run --project backend --locked --with notebook --with matplotlib --with seaborn --with xgboost --with mlflow jupyter notebook
```

Open `notebooks/Return_prediction_modeling.ipynb`. It reads the raw dataset, writes the processed CSV, and saves its experimental model to `models/notebook_model_data.joblib`. The final order-time evaluation runs the same fitting code as the app's model exporter.

Open [the order-time tuning notebook](notebooks/02_order_time_model_tuning.ipynb) for the model comparison, regularization search, threshold trade-off, and final holdout results. The exporter uses the selected logistic regression settings of `C=2` and a 44% threshold.

To execute the notebook's MLflow tracking cells, start a local tracking server first. From the repository root, run the following in a separate terminal.

```bat
uvx --from mlflow mlflow server --backend-store-uri sqlite:///mlflow.db --host 127.0.0.1 --port 5000
```

The notebook defaults to `http://127.0.0.1:5000` and accepts an `MLFLOW_TRACKING_URI` environment variable for another tracking server. The local MLflow database and generated experiment files are ignored by Git.
