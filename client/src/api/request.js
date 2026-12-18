const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = 'ApiError';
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

export async function requestWithMeta(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  const options = { method, headers, signal };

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
    const message = data && data.error ? data.error : `Request failed with status ${response.status}`;
    const details = data && Array.isArray(data.details) ? data.details : [];
    throw new ApiError(message, details);
  }

  return { data, headers: response.headers, status: response.status };
}

export async function request(path, options) {
  const result = await requestWithMeta(path, options);
  return result.data;
}
