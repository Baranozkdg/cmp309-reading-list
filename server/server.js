import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { PORT, CLIENT_ORIGIN, MONGODB_URI, JWT_SECRET } from './config.js';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';
import { User } from './models/User.js';
import { requestLogger } from './middleware/requestLogger.js';
import { requireAuth } from './middleware/auth.js';
import { registerAuthRoutes, meHandler } from './routes/auth.js';
import { registerAuthorRoutes } from './routes/authors.js';
import { registerBookRoutes } from './routes/books.js';
import { registerStatsRoute } from './routes/stats.js';

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be set and at least 32 characters long. Refusing to start.');
  process.exit(1);
}

async function start() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  } catch (error) {
    console.error(`Could not connect to MongoDB at ${MONGODB_URI}: ${error.message}`);
    process.exit(1);
  }

  try {
    await Promise.all([User.init(), Author.init(), Book.init()]);
  } catch (error) {
    console.error(`Could not prepare MongoDB indexes: ${error.message}`);
    process.exit(1);
  }

  const app = express();

  // Middleware order matters:
  // 1. logger: logs method, URL, status and duration for every request.
  // 2. cors: answers preflight OPTIONS before authentication is required.
  // 3. express.json(): parses JSON bodies before route handlers.
  app.use(requestLogger);
  app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count'] }));
  app.use(express.json());

  // Public authentication routes must be registered before the requireAuth prefix middleware.
  registerAuthRoutes(app);

  // requireAuth is applied to path prefixes so every current and future route under them is
  // protected automatically.
  app.use('/api/me', requireAuth);
  app.get('/api/me', meHandler);

  app.use('/api/books', requireAuth);
  app.use('/api/stats', requireAuth);
  app.use('/api/authors', requireAuth);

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
