// API constants and call helpers

export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export async function predictReturn(payload) {
  const res = await fetch(`${API_BASE}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      if (Array.isArray(err.detail)) {
        msg = err.detail.map(({ loc, msg: detail }) => {
          const field = loc?.slice(1).join(' ').replaceAll('_', ' ');
          return field ? `${field}: ${detail}` : detail;
        }).join(' ');
      } else {
        msg = err.detail || msg;
      }
    } catch { /* Keep the HTTP status when the response has no JSON body. */ }
    throw new Error(msg);
  }

  return res.json();
}

export async function fetchModelInfo(signal) {
  const res = await fetch(`${API_BASE}/model/info`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
