export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export async function predictReturn(payload) {
  const response = await fetch(`${API_BASE}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const error = new Error(typeof detail === 'string' ? detail : `Prediction request failed (HTTP ${response.status}).`);
    if (Array.isArray(detail)) {
      error.fieldErrors = Object.fromEntries(detail
        .filter(item => item.loc?.[0] === 'body' && item.loc.length === 2 && typeof item.msg === 'string')
        .map(item => [item.loc[1], item.msg]));
    }
    throw error;
  }
  return response.json();
}

export async function fetchModelInfo(signal) {
  const response = await fetch(`${API_BASE}/model/info`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
