import { request } from './request.js';

export function fetchAuthors(signal) {
  return request('/authors', { signal });
}

export function createAuthor(author) {
  return request('/authors', { method: 'POST', body: author });
}

export function updateAuthor(id, changes) {
  return request(`/authors/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });
}

export function deleteAuthor(id) {
  return request(`/authors/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
