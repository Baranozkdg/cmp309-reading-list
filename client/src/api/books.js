import { buildQueryString, request, requestWithMeta } from './request.js';

export async function fetchBooks(params = {}, signal) {
  const queryString = buildQueryString(params);
  const { data, headers } = await requestWithMeta(
    `/books${queryString ? `?${queryString}` : ''}`,
    { signal }
  );
  const headerTotal = Number(headers.get('X-Total-Count'));
  const total = Number.isFinite(headerTotal) ? headerTotal : data.length;
  return { books: data, total };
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
