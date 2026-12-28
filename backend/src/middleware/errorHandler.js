const env = require('../config/env');

function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for ${err.path}.`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    message = fields.length
      ? `A record with this ${fields.join(', ')} already exists.`
      : 'Duplicate record detected.';
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    message = `Uploaded file exceeds the ${env.maxUploadMb}MB limit.`;
  }

  if (statusCode >= 500 && env.isProd) {
    console.error('Server Error:', err);
    if (!err.exposeMessage) {
      message = 'Something went wrong on our server. Please try again.';
    }
  } else if (statusCode >= 500) {
    console.error('Server Error:', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.code && typeof err.code === 'string' ? { code: err.code } : {}),
  });
}

module.exports = { notFound, errorHandler };
