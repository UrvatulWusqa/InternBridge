class AppError extends Error {
  constructor(status, code, message, fields = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

const badRequest = (code, message, fields) => new AppError(400, code, message, fields);
const unauthorized = (message, code = 'UNAUTHORIZED') => new AppError(401, code, message);
const forbidden = (message, code = 'FORBIDDEN') => new AppError(403, code, message);
const notFound = (message = 'Not found') => new AppError(404, 'NOT_FOUND', message);
const conflict = (code, message, fields) => new AppError(409, code, message, fields);

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict };
