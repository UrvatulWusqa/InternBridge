const { validationResult, matchedData } = require('express-validator');
const { badRequest } = require('../services/errors');

// Runs the rules, then replaces the body with only the fields that the rules describe.
const validate = (rules) => [
  ...rules,
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const fields = {};
      for (const error of errors.array()) fields[error.path] ??= error.msg;
      throw badRequest('INVALID_INPUT', 'Please check the highlighted fields', fields);
    }
    req.body = matchedData(req, { locations: ['body'], includeOptionals: false });
    next();
  }
];

module.exports = validate;
