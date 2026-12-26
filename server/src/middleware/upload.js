const path = require('path');
const multer = require('multer');
const { env } = require('../config/env');
const { badRequest } = require('../services/errors');

const kinds = {
  pdf: {
    extension: '.pdf',
    message: 'Only PDF files are accepted',
    // The extension can be faked, so check that the content starts like a PDF.
    isValid: (buffer) => buffer.subarray(0, 5).toString('latin1') === '%PDF-'
  },
  csv: {
    extension: '.csv',
    message: 'Only CSV files are accepted',
    isValid: (buffer) => buffer.length > 0 && !buffer.includes(0)
  }
};

function uploadOne(field, kindName, { required = true } = {}) {
  const kind = kinds[kindName];
  const wrongType = () => badRequest('INVALID_FILE', kind.message, { [field]: kind.message });

  const parser = multer({
    storage: multer.memoryStorage(),
    defParamCharset: 'utf8', // Otherwise names in Urdu or with accents arrive garbled.
    limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 1, fields: 30, fieldSize: 50 * 1024 },
    fileFilter: (req, file, done) => {
      const ok = path.extname(file.originalname).toLowerCase() === kind.extension;
      done(ok ? null : wrongType(), ok);
    }
  }).single(field);

  const check = (req, res, next) => {
    if (!req.file) {
      if (required) throw badRequest('FILE_REQUIRED', 'Please choose a file', { [field]: 'Please choose a file' });
      return next();
    }
    if (!kind.isValid(req.file.buffer)) throw wrongType();
    next();
  };

  return [parser, check];
}

module.exports = { uploadOne };
