# ReturnIQ · Product Return Predictor

**Estimate the likelihood of an e-commerce product return before shipping.**

ReturnIQ is an end-to-end machine learning application that estimates return risk from order, product, and seller details available when an order is placed. A React interface sends the order to a FastAPI service, which validates the inputs and runs a trained scikit-learn logistic regression model.

[Live demo](https://returniq-v1.vercel.app/) · [Alternate frontend](https://returniq-mu.vercel.app/) · [Interactive API docs](https://returniq-api-beta.vercel.app/docs) · [API health](https://returniq-api-beta.vercel.app/health)

## Try the demo

1. Open the live demo and wait for **Model ready**.
2. Click **Load example**, or enter an order using the ranges shown in the form.
3. Click **Predict return risk** to see the estimated probability, predicted outcome, and risk band.

The built-in example produces a **5.09% estimated return probability** and a **No return predicted** verdict.

## Features

- Estimate return probability before shipping, with a binary verdict based on a 44% decision threshold.
- Show training-derived numeric ranges and category-specific subcategories in the form. Validate the same constraints at the API.
- Accept optional product, seller, and shipping inputs. Omitted numeric values use the medians fitted on the training split.
- Display model performance from the holdout set and expose input metadata through the API.
- Use a responsive interface with a probability gauge and persistent light and dark themes.

## Technology stack

| Area | Technologies |
| --- | --- |
| Modeling and preprocessing | Python 3.12, pandas, NumPy, scikit-learn, joblib |
| Exploration and experiment tracking | Jupyter, Matplotlib, seaborn, MLflow |
| Backend | FastAPI, Pydantic, Uvicorn |
| Frontend | React, JavaScript, Vite, CSS, Lucide |
| Dependencies and checks | uv, npm, Node.js test runner, Oxlint |
| Deployment | GitHub and Vercel |

## System architecture

```mermaid
flowchart LR
    A["React and Vite frontend"] -->|"GET model metadata / POST order"| B["FastAPI service"]
    B --> C["Validate and preprocess order"]
    C --> D["Logistic regression inference"]
    E["Versioned joblib artifact"] --> C
    E --> D
    D -->|"Probability and verdict"| A
```

Vercel hosts the frontend and backend as two projects connected to the same GitHub repository. The API loads the saved model and its preprocessing metadata at startup. The frontend fetches the model's accepted inputs before enabling the prediction form.

## Dataset and machine learning

| Item | Details |
| --- | --- |
| Raw data | [`data/raw/returns_dataset.csv`](data/raw/returns_dataset.csv) |
| Training data | [`data/processed/cleaned_returns.csv`](data/processed/cleaned_returns.csv) |
| Dataset size | 12,000 order records in the processed dataset |
| Target | `returned`, where 1 represents a returned order |
| Evaluation split | Stratified 80/20 split with seed 42, yielding 9,600 training orders and 2,400 holdout orders |
| Saved model | [`models/model_data.joblib`](models/model_data.joblib) |

### Preprocessing and model selection

1. The exploration notebook normalizes fulfillment labels, drops the order identifier, and applies `log1p` to price.
2. The deployed model uses order-time inputs. The exporter excludes delivery delay and support contacts because they can become known after the order. Historical rates should reflect information available when the order was placed.
3. The training split supplies the numeric medians, standardization parameters, category encoding, and accepted input ranges. Inference uses the same transformations and feature order.
4. The tuning notebook screens seven model configurations with stratified cross-validation, including logistic regression, spline logistic regression, and tree ensembles. It tunes regularization and the decision threshold using the training partition, then evaluates the selected configuration on the held-out orders.

The deployed configuration is **logistic regression with `C=2.0` and a 44% decision threshold**. The model provides the probability. The threshold determines the binary verdict, while the UI uses separate bands to communicate probability ranges.

### Holdout results

Both configurations were evaluated on the same 2,400 orders. The observed return rate was 30.38%.

| Metric | Previous model, 50% threshold | Deployed model, 44% threshold |
| --- | ---: | ---: |
| Accuracy | 83.75% | **83.54%** |
| Return precision | 76.12% | **72.88%** |
| Return recall | 67.76% | **72.98%** |
| Return-class F1 | 0.7170 | **0.7293** |
| ROC AUC | 0.9001 | **0.9000** |
| Brier score | 0.1129 | **0.1129** |

The tuned configuration identified **38 more actual returns** and flagged **43 more orders that did not return**. That raised return recall by about **5.2 percentage points** at the cost of lower precision.

[Exploratory modeling notebook](notebooks/Return_prediction_modeling.ipynb) · [Order-time model tuning and evaluation](notebooks/02_order_time_model_tuning.ipynb)

## Repository structure

```text
Product_Return_Predictor/
├── backend/                   # FastAPI app, schemas, inference, Python lockfile
├── frontend/                  # React interface, validation tests, npm lockfile
├── data/
│   ├── raw/                   # Input data for the exploration notebook
│   └── processed/             # Cleaned and engineered training data
├── models/
│   └── model_data.joblib      # Model, scaler, feature metadata, and holdout metrics
├── notebooks/                 # Data exploration, MLflow experiments, and model tuning
├── scripts/
│   └── train_and_export.py    # Reproduce the deployed model
└── README.md
```

## Run locally

Install Git, Python 3.12, [uv](https://docs.astral.sh/uv/getting-started/installation/), and Node.js 24 with npm.

```bash
git clone https://github.com/abhishekr1403/Product_Return_Predictor.git
cd Product_Return_Predictor
```

Start the backend in the first terminal.

```bash
cd backend
uv sync --locked
uv run --locked uvicorn backend.main:app --reload
```

From the repository root, start the frontend in a second terminal.

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite, normally [http://localhost:5173](http://localhost:5173). The frontend defaults to `http://localhost:8000` for the API, and FastAPI loads the committed model by default. Local API docs are available at [http://localhost:8000/docs](http://localhost:8000/docs).

### Environment variables

Use [`frontend/.env.example`](frontend/.env.example) and [`backend/.env.example`](backend/.env.example) as templates for local overrides.

| Variable | Project | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Frontend | Public API base URL without a trailing slash. Vite uses it at build time. |
| `MODEL_PATH` | Backend | Optional path to the joblib artifact. Relative paths resolve from the backend's working directory. |
| `ALLOWED_ORIGINS` | Backend | JSON array of frontend origins, including the scheme and host. |
| `APP_ENV` | Backend | Environment label. The default is `development`. |
| `MLFLOW_TRACKING_URI` | Notebook | Optional tracking server URL. Defaults to `http://127.0.0.1:5000`. |

## API reference

| Method | Route | Description |
| --- | --- | --- |
| GET | `/health` | Confirm the service started and loaded its model. |
| GET | `/model/info` | View model metrics, threshold, supported input ranges, and category combinations. |
| POST | `/predict` | Estimate return probability for one order and return a binary verdict. |
| GET | `/docs` | Open the interactive Swagger UI. |
| GET | `/redoc` | View the ReDoc reference. |
| GET | `/openapi.json` | Download the OpenAPI schema. |

### Example prediction

Send the following JSON to `POST /predict` using the [live Swagger UI](https://returniq-api-beta.vercel.app/docs) or your local API.

```json
{
  "product_category": "Electronics",
  "sub_category": "Laptops",
  "brand": "Brand_21",
  "price": 1581.93,
  "fulfillment_type": "Marketplace Fulfilled",
  "payment_method": "UPI",
  "product_page_views": 12
}
```

Example response from the deployed model.

```json
{
  "will_return": false,
  "return_probability": 0.05085651907577295,
  "confidence": "High",
  "threshold_used": 0.44,
  "model_name": "Logistic Regression"
}
```

Price is entered in INR. Historical rate fields take fractions such as `0.12` for 12%, while the discount field takes a percentage such as `12` for 12%. The API returns HTTP 422 with field details for invalid input. The response field `confidence` describes how far the estimate sits from the decision threshold. The UI labels it **decision strength**.

## Reproduce the model

From the repository root, run the exporter against the committed processed dataset. It writes `models/model_data.joblib`. Restart the backend after replacing the artifact.

```bash
uv run --project backend --locked python scripts/train_and_export.py
```

To explore the data and rerun model comparisons, launch Jupyter with the notebook dependencies.

```bash
uv run --project backend --locked --with notebook --with matplotlib --with seaborn --with xgboost --with mlflow jupyter notebook
```

Start the MLflow server in a separate terminal before running the experiment-tracking cells.

```bash
uvx --from mlflow mlflow server --backend-store-uri sqlite:///mlflow.db --host 127.0.0.1 --port 5000
```

The exploration notebook logs model comparisons in the **Model Comparison for Return_Prediction_Project** experiment. The production exporter writes the served artifact, while the exploration notebook writes its experimental artifact to `models/notebook_model_data.joblib`.

## Testing

From `frontend/`, run the automated form validation checks, lint, and production build.

```bash
npm ci
npm test
npm run lint
npm run build
```

To smoke-test a deployment, check `/health` for `"model_loaded": true`, verify that `/model/info` includes input ranges, and run **Load example → Predict return risk** from the deployed frontend.

## Deploy to Vercel

Import this repository twice in Vercel and select `main` as the production branch for both projects.

| Setting | Backend project | Frontend project |
| --- | --- | --- |
| Root Directory | `backend` | `frontend` |
| Framework Preset | FastAPI | Vite |
| Install Command | Default from the Python project and lockfile | `npm ci` |
| Build Command | Use the build script declared in `backend/pyproject.toml` | `npm run build` |
| Output Directory | Framework default | `dist` |

The backend build uses `src.backend.main:app` and copies `../models/model_data.joblib` into its deployment directory. Allow the backend build to read source files outside its root so it can access the committed artifact.

Set the frontend's Production `VITE_API_BASE_URL` as a **Config** variable. The live deployment uses:

```env
VITE_API_BASE_URL=https://returniq-api-beta.vercel.app
```

Set these Production variables on the backend. When deploying your own copy, substitute the frontend domains assigned to your project.

```env
MODEL_PATH=models/model_data.joblib
APP_ENV=production
ALLOWED_ORIGINS=["https://returniq-mu.vercel.app","https://returniq-v1.vercel.app"]
```

Redeploy the project whose variables you changed. Check the backend's `/health` endpoint and the frontend's **Model ready** status after deployment.

## Limitations

- The reported metrics come from a single stratified holdout of the bundled dataset. Performance may vary across merchants, product mixes, and time periods.
- Valid predictions are limited to the model's training ranges and known category combinations. Historical rate inputs depend on accurate order-time snapshots.
- The output estimates the risk of a return. Decisions about fulfillment or customer treatment require business context.
- Dataset provenance and upstream licensing are undocumented in this repository.

## Author

**Abhishek** · [GitHub profile](https://github.com/abhishekr1403)
