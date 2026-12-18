const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const TOKEN_KEY = 'readinglist_token';

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

// Loaded when this module is first imported, which happens before React renders, so the token
// is already available to the request helper for the first request after a page reload.
let authToken = readStoredToken();
let unauthorizedHandler = null;

export function getAuthToken() {
  return authToken;
}

export function setAuthToken(token) {
  authToken = token || null;
  try {
    if (authToken) {
      localStorage.setItem(TOKEN_KEY, authToken);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors (for example private mode restrictions).
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function formatApiError(error) {
  if (error && error.name === 'ApiError' && Array.isArray(error.details) && error.details.length > 0) {
    return `${error.message}: ${error.details.join('; ')}`;
  }
  return error && error.message ? error.message : 'Request failed';
}

export function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value));
    }
  }
  return query.toString();
}

export async function requestWithMeta(path, { method = 'GET', body, signal, auth = true } = {}) {
  const headers = {};
  const options = { method, headers, signal };
  const token = auth ? authToken : null;

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_ORIGIN}/api${path}`, options);

  let data = null;
  if (response.status !== 204) {
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
  }

  if (!response.ok) {
    if (response.status === 401 && token && unauthorizedHandler) {
      unauthorizedHandler(data && data.error ? data.error : 'Unauthorized');
    }
    const message = data && data.error ? data.error : `Request failed with status ${response.status}`;
    const details = data && Array.isArray(data.details) ? data.details : [];
    throw new ApiError(response.status, message, details);
  }

  return { data, headers: response.headers, status: response.status };
}

export async function request(path, options) {
  const result = await requestWithMeta(path, options);
  return result.data;
}
