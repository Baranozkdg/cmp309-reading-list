const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const API_ROOT = `${API_ORIGIN}/api`;

async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  const options = { method, headers, signal };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_ROOT}${path}`, options);

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message = data && data.error ? data.error : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export function fetchBooks(params = {}, signal) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value));
    }
  }
  const queryString = query.toString();
  return request(`/books${queryString ? `?${queryString}` : ''}`, { signal });
}

export function fetchBookById(id, signal) {
  return request(`/books/${encodeURIComponent(id)}`, { signal });
}

export function fetchStats(signal) {
  return request('/stats', { signal });
}

export function createBook(book) {
  return request('/books', { method: 'POST', body: book });
}

export function updateBook(id, book) {
  return request(`/books/${encodeURIComponent(id)}`, { method: 'PUT', body: book });
}

export function patchBook(id, changes) {
  return request(`/books/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });
}

export function deleteBook(id) {
  return request(`/books/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
