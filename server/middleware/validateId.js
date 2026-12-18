import mongoose from 'mongoose';

export function validateId(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    res.status(400).json({ error: 'Invalid id' });
    return;
  }
  next();
}
