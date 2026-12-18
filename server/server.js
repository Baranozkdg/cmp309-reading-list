import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';
import { registerAuthorRoutes } from './routes/authors.js';
import { registerBookRoutes } from './routes/books.js';
import { registerStatsRoute } from './routes/stats.js';

const PORT = Number(process.env.PORT) || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

async function start() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  } catch (error) {
    console.error(`Could not connect to MongoDB at ${MONGODB_URI}: ${error.message}`);
    process.exit(1);
  }

  try {
    await Promise.all([Author.init(), Book.init()]);
  } catch (error) {
    console.error(`Could not prepare MongoDB indexes: ${error.message}`);
    process.exit(1);
  }

  const app = express();
  app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count'] }));
  app.use(express.json());

  registerAuthorRoutes(app);
  registerBookRoutes(app);
  registerStatsRoute(app);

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
}

start();
