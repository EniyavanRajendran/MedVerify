import { get } from 'svelte/store';
import { authStore, setAuthSession, clearAuthSession } from '../stores/auth.js';

const BASE = '/api/v1';

async function tryRefresh() {
  const current = get(authStore);
  if (!current?.refreshToken) return false;
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: current.refreshToken })
    });
    if (!res.ok) return false;
    const json = await res.json();
    if (json?.data?.accessToken) {
      setAuthSession({
        ...current,
        accessToken: json.data.accessToken,
        refreshToken: json.data.refreshToken
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function request(method, path, body = null, isFormData = false, retried = false) {
  const session = get(authStore);
  const headers = {};
  if (session?.accessToken) {
    headers.Authorization = `Bearer ${session.accessToken}`;
  }
  if (!isFormData && body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === null ? undefined : isFormData ? body : JSON.stringify(body)
  });

  if (res.status === 401 && !retried && session?.refreshToken && !path.startsWith('/auth/login')) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request(method, path, body, isFormData, true);
    }
    clearAuthSession();
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  }

  const json = await res.json();
  if (!res.ok || json.success === false) {
    const err = new Error(json.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  del: (path) => request('DELETE', path),
  upload: (path, formData) => request('POST', path, formData, true)
};
