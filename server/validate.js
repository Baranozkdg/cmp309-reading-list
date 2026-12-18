export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
export const SORT_FIELDS = ['title', 'author', 'year', 'rating'];
export const ORDER_VALUES = ['asc', 'desc'];

export function parseBookId(rawId) {
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) {
    return { error: 'Book id must be a positive integer' };
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id)) {
    return { error: 'Book id must be a positive integer' };
  }
  return { id };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateStringField(value, fieldName, { min = 1, max = 100 } = {}) {
  if (typeof value !== 'string') {
    return { error: `${fieldName} must be a string` };
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    return { error: `${fieldName} must be between ${min} and ${max} characters after trimming` };
  }
  return { value: trimmed };
}

function validateCompleteBook(input) {
  if (!isPlainObject(input)) {
    return { error: 'Request body must be a JSON object' };
  }

  const titleResult = validateStringField(input.title, 'title');
  if (titleResult.error) {
    return { error: titleResult.error };
  }

  const authorResult = validateStringField(input.author, 'author');
  if (authorResult.error) {
    return { error: authorResult.error };
  }

  const currentYear = new Date().getFullYear();
  if (!Number.isInteger(input.year) || input.year < 1000 || input.year > currentYear) {
    return { error: `year must be an integer between 1000 and ${currentYear}` };
  }

  if (typeof input.genre !== 'string' || !GENRES.includes(input.genre)) {
    return { error: `genre must be one of: ${GENRES.join(', ')}` };
  }

  const read = input.read === undefined ? false : input.read;
  if (typeof read !== 'boolean') {
    return { error: 'read must be a boolean' };
  }

  const rating = input.rating === undefined ? null : input.rating;
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    return { error: 'rating must be an integer from 1 to 5 or null' };
  }

  if (rating !== null && read !== true) {
    return { error: 'rating is allowed only when read is true' };
  }

  return {
    value: {
      title: titleResult.value,
      author: authorResult.value,
      year: input.year,
      genre: input.genre,
      read,
      rating,
    },
  };
}

export function validateCreateBook(body) {
  return validateCompleteBook(body);
}

export function validateReplaceBook(body) {
  return validateCompleteBook(body);
}

export function validatePatchBook(existingBook, body) {
  if (!isPlainObject(body)) {
    return { error: 'Request body must be a JSON object' };
  }

  const allowedFields = ['title', 'author', 'year', 'genre', 'read', 'rating'];
  const merged = {
    title: existingBook.title,
    author: existingBook.author,
    year: existingBook.year,
    genre: existingBook.genre,
    read: existingBook.read,
    rating: existingBook.rating,
  };

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      merged[field] = body[field];
    }
  }

  return validateCompleteBook(merged);
}

export function validateBookQuery(query) {
  const knownParams = ['genre', 'read', 'q', 'sort', 'order', 'limit', 'page'];

  for (const key of knownParams) {
    if (Array.isArray(query[key])) {
      return { error: `Query parameter "${key}" must not be repeated` };
    }
  }

  const result = {
    genre: undefined,
    read: undefined,
    q: undefined,
    sort: 'id',
    order: 'asc',
    limit: 50,
    page: 1,
  };

  if (query.genre !== undefined) {
    if (typeof query.genre !== 'string' || !GENRES.includes(query.genre)) {
      return { error: `genre must be one of: ${GENRES.join(', ')}` };
    }
    result.genre = query.genre;
  }

  if (query.read !== undefined) {
    if (query.read !== 'true' && query.read !== 'false') {
      return { error: 'read must be "true" or "false"' };
    }
    result.read = query.read === 'true';
  }

  if (query.q !== undefined) {
    if (typeof query.q !== 'string') {
      return { error: 'q must be a string' };
    }
    result.q = query.q;
  }

  if (query.sort !== undefined) {
    if (typeof query.sort !== 'string' || !SORT_FIELDS.includes(query.sort)) {
      return { error: `sort must be one of: ${SORT_FIELDS.join(', ')}` };
    }
    result.sort = query.sort;
  }

  if (query.order !== undefined) {
    if (typeof query.order !== 'string' || !ORDER_VALUES.includes(query.order)) {
      return { error: 'order must be "asc" or "desc"' };
    }
    result.order = query.order;
  }

  if (query.limit !== undefined) {
    if (typeof query.limit !== 'string' || !/^\d+$/.test(query.limit)) {
      return { error: 'limit must be an integer between 1 and 50' };
    }
    const limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return { error: 'limit must be an integer between 1 and 50' };
    }
    result.limit = limit;
  }

  if (query.page !== undefined) {
    if (typeof query.page !== 'string' || !/^\d+$/.test(query.page)) {
      return { error: 'page must be a positive integer' };
    }
    const page = Number(query.page);
    if (!Number.isInteger(page) || page < 1) {
      return { error: 'page must be a positive integer' };
    }
    result.page = page;
  }

  return { value: result };
}
