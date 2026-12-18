import { Author } from '../models/Author.js';
import { Book } from '../models/Book.js';
import { validateId } from '../middleware/validateId.js';
import { requireRole } from '../middleware/auth.js';
import { handleDbError } from '../dbErrors.js';

const AUTHOR_FIELDS = ['name', 'born'];

function pickAuthorFields(body) {
  const result = {};
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    for (const field of AUTHOR_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        result[field] = body[field];
      }
    }
  }
  return result;
}

export function registerAuthorRoutes(app) {
  app.get('/api/authors', async (req, res, next) => {
    try {
      const authors = await Author.find().sort({ name: 1 });
      res.json(authors);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.get('/api/authors/:id', validateId, async (req, res, next) => {
    try {
      const author = await Author.findById(req.params.id);
      if (!author) {
        res.status(404).json({ error: 'Author not found' });
        return;
      }
      res.json(author);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.post('/api/authors', async (req, res, next) => {
    try {
      const author = await Author.create(pickAuthorFields(req.body));
      res.status(201).location(`/api/authors/${author.id}`).json(author);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.patch('/api/authors/:id', validateId, requireRole('admin'), async (req, res, next) => {
    try {
      const author = await Author.findById(req.params.id);
      if (!author) {
        res.status(404).json({ error: 'Author not found' });
        return;
      }
      author.set(pickAuthorFields(req.body));
      await author.validate();
      await author.save();
      res.json(author);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.delete('/api/authors/:id', validateId, requireRole('admin'), async (req, res, next) => {
    try {
      const author = await Author.findById(req.params.id);
      if (!author) {
        res.status(404).json({ error: 'Author not found' });
        return;
      }
      const bookCount = await Book.countDocuments({ author: author._id });
      if (bookCount > 0) {
        res.status(409).json({ error: 'Cannot delete an author who still has books' });
        return;
      }
      await author.deleteOne();
      res.status(204).end();
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });
}
