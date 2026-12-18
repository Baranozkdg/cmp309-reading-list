import mongoose from 'mongoose';
import { Author } from '../models/Author.js';
import { Book, GENRES } from '../models/Book.js';
import { validateId } from '../middleware/validateId.js';
import { handleDbError } from '../dbErrors.js';

const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];
const SORT_FIELDS = ['title', 'year', 'rating', 'createdAt'];
const ORDER_VALUES = ['asc', 'desc'];

function pickBookFields(body) {
  const result = {};
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    for (const field of BOOK_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        result[field] = body[field];
      }
    }
  }
  return result;
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseBookQuery(query) {
  const knownParams = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];
  for (const key of knownParams) {
    if (Array.isArray(query[key])) {
      return { error: `Query parameter "${key}" must not be repeated` };
    }
  }

  const parsed = {
    genre: undefined,
    read: undefined,
    author: undefined,
    tag: undefined,
    q: undefined,
    sort: 'createdAt',
    order: 'asc',
    limit: 10,
    page: 1,
  };

  if (query.genre !== undefined) {
    if (typeof query.genre !== 'string' || !GENRES.includes(query.genre)) {
      return { error: `genre must be one of: ${GENRES.join(', ')}` };
    }
    parsed.genre = query.genre;
  }

  if (query.read !== undefined) {
    if (query.read !== 'true' && query.read !== 'false') {
      return { error: 'read must be "true" or "false"' };
    }
    parsed.read = query.read === 'true';
  }

  if (query.author !== undefined) {
    if (typeof query.author !== 'string' || !mongoose.isObjectIdOrHexString(query.author)) {
      return { error: 'author must be a valid author id' };
    }
    parsed.author = query.author;
  }

  if (query.tag !== undefined) {
    if (typeof query.tag !== 'string' || query.tag.trim().length === 0 || query.tag.trim().length > 20) {
      return { error: 'tag must be between 1 and 20 characters' };
    }
    parsed.tag = query.tag.trim().toLowerCase();
  }

  if (query.q !== undefined) {
    if (typeof query.q !== 'string') {
      return { error: 'q must be a string' };
    }
    parsed.q = query.q;
  }

  if (query.sort !== undefined) {
    if (typeof query.sort !== 'string' || !SORT_FIELDS.includes(query.sort)) {
      return { error: `sort must be one of: ${SORT_FIELDS.join(', ')}` };
    }
    parsed.sort = query.sort;
  }

  if (query.order !== undefined) {
    if (typeof query.order !== 'string' || !ORDER_VALUES.includes(query.order)) {
      return { error: 'order must be "asc" or "desc"' };
    }
    parsed.order = query.order;
  }

  if (query.limit !== undefined) {
    if (typeof query.limit !== 'string' || !/^\d+$/.test(query.limit)) {
      return { error: 'limit must be an integer between 1 and 50' };
    }
    const limit = Number(query.limit);
    if (limit < 1 || limit > 50) {
      return { error: 'limit must be an integer between 1 and 50' };
    }
    parsed.limit = limit;
  }

  if (query.page !== undefined) {
    if (typeof query.page !== 'string' || !/^\d+$/.test(query.page)) {
      return { error: 'page must be a positive integer' };
    }
    const page = Number(query.page);
    if (page < 1) {
      return { error: 'page must be a positive integer' };
    }
    parsed.page = page;
  }

  return { value: parsed };
}

async function ensureAuthorExists(authorId, res) {
  if (!mongoose.isObjectIdOrHexString(authorId)) {
    res.status(400).json({ error: 'author must be a valid author id' });
    return false;
  }
  const exists = await Author.exists({ _id: authorId });
  if (!exists) {
    res.status(400).json({ error: 'Author does not exist' });
    return false;
  }
  return true;
}

export function registerBookRoutes(app) {
  app.get('/api/books', async (req, res, next) => {
    try {
      const parsed = parseBookQuery(req.query);
      if (parsed.error) {
        res.status(400).json({ error: parsed.error });
        return;
      }
      const { genre, read, author, tag, q, sort, order, limit, page } = parsed.value;

      const filter = { owner: req.user._id };
      if (genre !== undefined) filter.genre = genre;
      if (read !== undefined) filter.read = read;
      if (author !== undefined) filter.author = author;
      if (tag !== undefined) filter.tags = tag;
      if (q !== undefined && q !== '') {
        filter.title = { $regex: escapeRegex(q), $options: 'i' };
      }

      const direction = order === 'desc' ? -1 : 1;
      const skip = (page - 1) * limit;
      const [books, total] = await Promise.all([
        Book.find(filter)
          .sort({ [sort]: direction, _id: 1 })
          .skip(skip)
          .limit(limit)
          .populate('author'),
        Book.countDocuments(filter),
      ]);

      res.set('X-Total-Count', String(total));
      res.json(books);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.get('/api/books/:id', validateId, async (req, res, next) => {
    try {
      const book = await Book.findOne({ _id: req.params.id, owner: req.user._id }).populate('author');
      if (!book) {
        res.status(404).json({ error: 'Book not found' });
        return;
      }
      res.json(book);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.post('/api/books', async (req, res, next) => {
    try {
      const payload = pickBookFields(req.body);
      if (payload.author !== undefined) {
        const authorOk = await ensureAuthorExists(payload.author, res);
        if (!authorOk) return;
      }
      // The owner always comes from the authenticated user, never from the request body.
      const book = await Book.create({ ...payload, owner: req.user._id });
      await book.populate('author');
      res.status(201).location(`/api/books/${book.id}`).json(book);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.put('/api/books/:id', validateId, async (req, res, next) => {
    try {
      const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
      if (!book) {
        res.status(404).json({ error: 'Book not found' });
        return;
      }
      const fields = pickBookFields(req.body);
      if (fields.author !== undefined) {
        const authorOk = await ensureAuthorExists(fields.author, res);
        if (!authorOk) return;
      }
      book.set({
        title: fields.title,
        author: fields.author,
        year: fields.year,
        genre: fields.genre === undefined ? 'other' : fields.genre,
        read: fields.read === undefined ? false : fields.read,
        rating: fields.rating === undefined ? null : fields.rating,
        tags: fields.tags === undefined ? [] : fields.tags,
      });
      await book.validate();
      await book.save();
      await book.populate('author');
      res.json(book);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.patch('/api/books/:id', validateId, async (req, res, next) => {
    try {
      const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
      if (!book) {
        res.status(404).json({ error: 'Book not found' });
        return;
      }
      const fields = pickBookFields(req.body);
      if (fields.author !== undefined) {
        const authorOk = await ensureAuthorExists(fields.author, res);
        if (!authorOk) return;
      }
      book.set(fields);
      await book.validate();
      await book.save();
      await book.populate('author');
      res.json(book);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.delete('/api/books/:id', validateId, async (req, res, next) => {
    try {
      const deleted = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
      if (!deleted) {
        res.status(404).json({ error: 'Book not found' });
        return;
      }
      res.status(204).end();
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });
}
