import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User, EMAIL_REGEX } from '../models/User.js';
import { handleDbError } from '../dbErrors.js';
import { JWT_SECRET, JWT_EXPIRES_IN } from '../config.js';

const BCRYPT_COST = 12;
// A real cost-12 hash used only to keep unknown-email logins as slow as wrong-password logins.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing-only', BCRYPT_COST);
const INVALID_CREDENTIALS = 'Invalid email or password';

function readBody(req) {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    return req.body;
  }
  return {};
}

export function registerAuthRoutes(app) {
  app.post('/api/auth/register', async (req, res, next) => {
    try {
      const { email, password } = readBody(req);

      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'email and password must be strings' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (!EMAIL_REGEX.test(normalizedEmail)) {
        res.status(400).json({ error: 'email must be a valid email address' });
        return;
      }

      if (password.length < 8) {
        res.status(400).json({ error: 'password must be at least 8 characters' });
        return;
      }

      if (Buffer.byteLength(password, 'utf8') > 72) {
        res.status(400).json({ error: 'password must be at most 72 bytes' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
      // Only email, passwordHash and the fixed role are used: role or other fields in the
      // request body are ignored.
      const user = await User.create({ email: normalizedEmail, passwordHash, role: 'user' });
      res.status(201).json(user);
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const { email, password } = readBody(req);

      if (typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'email and password must be strings' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

      // Always run bcrypt.compare, even for an unknown email, to reduce timing differences.
      const passwordMatches = await bcrypt.compare(
        password,
        user ? user.passwordHash : DUMMY_HASH
      );

      if (!user || !passwordMatches) {
        res.set('WWW-Authenticate', 'Bearer');
        res.status(401).json({ error: INVALID_CREDENTIALS });
        return;
      }

      const token = jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: JWT_EXPIRES_IN,
      });

      res.json({ token, user: user.toJSON() });
    } catch (error) {
      if (handleDbError(error, res, next)) return;
      next(error);
    }
  });
}

export function meHandler(req, res) {
  res.json(req.user);
}
