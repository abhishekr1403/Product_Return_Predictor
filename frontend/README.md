# Frontend

The React and Vite application collects order details and displays predictions from the FastAPI service. See the [root README](../README.md#run-locally) for local setup and API configuration.

The form gets numeric limits and category combinations from `GET /model/info`. It validates inputs before submitting a prediction and shows field errors returned by the API.

Run `npm test` to check form validation and `npm run build` to produce the production build in `dist/`.
