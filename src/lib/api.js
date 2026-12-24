import { handleLocalApi } from './localStore.js';

const TOKEN_KEY = 'ekhairat_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function isStaticEnvironment() {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'file:' ||
    window.location.hostname.endsWith('github.io')
  );
}

export async function apiFetch(path, options = {}) {
  const token = getToken();

  // If opened directly via file:// or hosted on GitHub Pages, or if token is a local token, use standalone engine
  if (isStaticEnvironment() || (token && token.startsWith('local:'))) {
    return handleLocalApi(path, options, token);
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(`/api${path}`, {
      ...options,
      headers,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      // Static server without /api backend -> fallback to standalone engine
      return handleLocalApi(path, options, token);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Ralat permintaan (${res.status})`);
    }
    return data;
  } catch (err) {
    if (err.name === 'TypeError') {
      return handleLocalApi(path, options, token);
    }
    throw err;
  }
}
