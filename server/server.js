import express from 'express';
import cors from 'cors';
import {
  parseBookId,
  validateBookQuery,
  validateCreateBook,
  validatePatchBook,
  validateReplaceBook,
} from './validate.js';
import {
  listBooks,
  getBookById,
  createBook,
  replaceBook,
  deleteBook,
  getStats,
} from './booksStore.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

app.get('/api/books', async (req, res) => {
  const queryResult = validateBookQuery(req.query);
  if (queryResult.error) {
    res.status(400).json({ error: queryResult.error });
    return;
  }
  const books = await listBooks(queryResult.value);
  res.json(books);
});

app.get('/api/stats', async (req, res) => {
  const stats = await getStats();
  res.json(stats);
});

app.get('/api/books/:id', async (req, res) => {
  const idResult = parseBookId(req.params.id);
  if (idResult.error) {
    res.status(400).json({ error: idResult.error });
    return;
  }
  const book = await getBookById(idResult.id);
  if (!book) {
    res.status(404).json({ error: 'Book not found' });
    return;
  }
  res.json(book);
});

app.post('/api/books', async (req, res) => {
  const validation = validateCreateBook(req.body);
  if (validation.error) {
    res.status(400).json({ error: validation.error });
    return;
  }
  const result = await createBook(validation.value);
  if (result.conflict) {
    res.status(409).json({ error: 'A book with the same title and author already exists' });
    return;
  }
  res.status(201).location(`/api/books/${result.book.id}`).json(result.book);
});

app.put('/api/books/:id', async (req, res) => {
  const idResult = parseBookId(req.params.id);
  if (idResult.error) {
    res.status(400).json({ error: idResult.error });
    return;
  }
  const validation = validateReplaceBook(req.body);
  if (validation.error) {
    res.status(400).json({ error: validation.error });
    return;
  }
  const existing = await getBookById(idResult.id);
  if (!existing) {
    res.status(404).json({ error: 'Book not found' });
    return;
  }
  const result = await replaceBook(idResult.id, validation.value);
  if (result.notFound) {
    res.status(404).json({ error: 'Book not found' });
    return;
  }
  if (result.conflict) {
    res.status(409).json({ error: 'A book with the same title and author already exists' });
    return;
  }
  res.json(result.book);
});

app.patch('/api/books/:id', async (req, res) => {
  const idResult = parseBookId(req.params.id);
  if (idResult.error) {
    res.status(400).json({ error: idResult.error });
    return;
  }
  const existing = await getBookById(idResult.id);
  if (!existing) {
    res.status(404).json({ error: 'Book not found' });
    return;
  }
  const validation = validatePatchBook(existing, req.body);
  if (validation.error) {
    res.status(400).json({ error: validation.error });
    return;
  }
  const result = await replaceBook(idResult.id, validation.value);
  if (result.notFound) {
    res.status(404).json({ error: 'Book not found' });
    return;
  }
  if (result.conflict) {
    res.status(409).json({ error: 'A book with the same title and author already exists' });
    return;
  }
  res.json(result.book);
});

app.delete('/api/books/:id', async (req, res) => {
  const idResult = parseBookId(req.params.id);
  if (idResult.error) {
    res.status(400).json({ error: idResult.error });
    return;
  }
  const deleted = await deleteBook(idResult.id);
  if (!deleted) {
    res.status(404).json({ error: 'Book not found' });
    return;
  }
  res.status(204).end();
});

app.get('/api/crash', async () => {
  throw new Error('Deliberate crash route to test the error handler');
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((req, res) => {
  res.status(404).type('text/plain').send('Not found');
});

app.use((err, req, res, next) => {
  if (
    err.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && err.status === 400 && 'body' in err)
  ) {
    res.status(400).json({ error: 'Malformed JSON body' });
    return;
  }
  console.error('Unexpected error:', err.message);
  res.status(500).json({ error: 'Something went wrong' });
});

app.listen(PORT, () => {
  console.log(`Reading List API is running at http://localhost:${PORT}`);
  console.log(`Allowed client origin: ${CLIENT_ORIGIN}`);
});
