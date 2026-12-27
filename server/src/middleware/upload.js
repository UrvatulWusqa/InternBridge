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
  docx: {
    extension: '.docx',
    message: 'Only Word files (.docx) are accepted',
    // A Word file is a ZIP archive with this part inside.
    isValid: (buffer) => buffer.subarray(0, 4).toString('latin1') === 'PK\x03\x04' && buffer.includes('word/document.xml')
  },
  csv: {
    extension: '.csv',
    message: 'Only CSV files are accepted',
    isValid: (buffer) => buffer.length > 0 && !buffer.includes(0)
  }
};

function readFiles(kind, files) {
  return multer({
    storage: multer.memoryStorage(),
    defParamCharset: 'utf8', // Otherwise names in Urdu or with accents arrive garbled.
    limits: { fileSize: env.maxUploadMb * 1024 * 1024, files, fields: 30, fieldSize: 50 * 1024 },
    fileFilter: (req, file, done) => {
      const ok = path.extname(file.originalname).toLowerCase() === kind.extension;
      done(ok ? null : wrongType(kind, file.fieldname), ok);
    }
  });
}
const wrongType = (kind, field) => badRequest('INVALID_FILE', kind.message, { [field]: kind.message });

function uploadOne(field, kindName, { required = true } = {}) {
  const kind = kinds[kindName];
  const check = (req, res, next) => {
    if (!req.file) {
      if (required) throw badRequest('FILE_REQUIRED', 'Please choose a file', { [field]: 'Please choose a file' });
      return next();
    }
    if (!kind.isValid(req.file.buffer)) throw wrongType(kind, field);
    next();
  };

  return [readFiles(kind, 1).single(field), check];
}

/** One optional file for each field. `req.files` becomes { field: file }. */
function uploadSome(fields, kindName) {
  const kind = kinds[kindName];
  const check = (req, res, next) => {
    req.files = Object.fromEntries(Object.entries(req.files ?? {}).map(([field, [file]]) => [field, file]));
    for (const [field, file] of Object.entries(req.files)) if (!kind.isValid(file.buffer)) throw wrongType(kind, field);
    next();
  };
  return [readFiles(kind, fields.length).fields(fields.map((name) => ({ name, maxCount: 1 }))), check];
}

module.exports = { uploadOne, uploadSome };
