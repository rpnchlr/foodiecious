export const notFound = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
};

export const errorHandler = (error, req, res, next) => {
  console.error(error);

  if (error.code === 11000) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return res.status(409).json({ message: 'This record is still being used by another record' });
  }

  if (error.code === 'SQLITE_BUSY') {
    return res.status(503).json({ message: 'Database is temporarily busy' });
  }

  if (error.name === 'ValidationError') {
    const fields = Object.values(error.errors).map((item) => item.message);
    return res.status(400).json({ message: 'Validation failed', fields });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({ message: 'The provided ID is invalid' });
  }

  if (error.name === 'MongoServerSelectionError' || error.name === 'MongooseServerSelectionError') {
    return res.status(503).json({ message: 'Database is currently unavailable' });
  }

  if (error.name === 'MongooseError' && /buffering timed out|topology/i.test(error.message)) {
    return res.status(503).json({ message: 'Database is currently unavailable' });
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must contain valid JSON' });
  }

  res.status(error.statusCode || 500).json({
    message: error.statusCode ? error.message : 'An unexpected server error occurred'
  });
};
