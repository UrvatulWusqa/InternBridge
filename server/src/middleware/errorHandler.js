const multer = require('multer');
const { env } = require('../config/env');
const { AppError, badRequest, conflict, notFound } = require('../services/errors');

function toAppError(err) {
  if (err instanceof AppError) return err;
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? `The file is larger than ${env.maxUploadMb} MB`
      : 'The upload could not be read';
    return badRequest('INVALID_FILE', message, err.field ? { [err.field]: message } : {});
  }
  // MongoDB code for breaking a unique index
  if (err.code === 11000) return conflict('DUPLICATE', 'This record already exists');
  if (err.name === 'CastError') return notFound();
  if (err.type === 'entity.parse.failed') return badRequest('INVALID_JSON', 'The request could not be read');
  if (err.type === 'entity.too.large') return badRequest('TOO_LARGE', 'The request is too large');
  // Express marks other bad requests itself, such as a broken web address.
  if (err.status >= 400 && err.status < 500) return new AppError(err.status, 'BAD_REQUEST', 'The request could not be read');
  return null;
}

// Express recognises an error handler by its four parameters.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const known = toAppError(err);
  if (!known) console.error(err);
  const { status, code, message, fields } =
    known || new AppError(500, 'SERVER_ERROR', 'Something went wrong. Please try again');
  res.status(status).json({ error: { code, message, fields } });
}

module.exports = errorHandler;
