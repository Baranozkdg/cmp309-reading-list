export function handleDbError(error, res, next) {
  if (error && error.name === 'ValidationError') {
    res.status(400).json({
      error: 'Validation failed',
      details: Object.values(error.errors).map((item) => item.message),
    });
    return true;
  }

  if (error && error.name === 'CastError') {
    res.status(400).json({ error: `Invalid value for ${error.path}` });
    return true;
  }

  if (error && error.code === 11000) {
    const keys = Object.keys(error.keyPattern || error.keyValue || {});
    let message = 'Duplicate value violates a unique rule';
    if (keys.includes('email')) {
      message = 'An account with this email already exists';
    } else if (keys.includes('name')) {
      message = 'An author with this name already exists';
    } else if (keys.includes('title')) {
      message = 'A book with this title already exists for this author';
    }
    res.status(409).json({ error: message });
    return true;
  }

  return false;
}
