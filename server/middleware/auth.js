import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { JWT_SECRET } from '../config.js';

function sendUnauthorized(res) {
  res.set('WWW-Authenticate', 'Bearer');
  res.status(401).json({ error: 'Unauthorized' });
}

export async function requireAuth(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    sendUnauthorized(res);
    return;
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    sendUnauthorized(res);
    return;
  }

  if (typeof payload !== 'object' || payload === null || typeof payload.sub !== 'string') {
    sendUnauthorized(res);
    return;
  }

  if (!mongoose.isObjectIdOrHexString(payload.sub)) {
    sendUnauthorized(res);
    return;
  }

  let user;
  try {
    user = await User.findById(payload.sub);
  } catch (error) {
    // A database failure while loading the user is a server error, not a 401.
    next(error);
    return;
  }

  if (!user) {
    sendUnauthorized(res);
    return;
  }

  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      sendUnauthorized(res);
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    next();
  };
}
