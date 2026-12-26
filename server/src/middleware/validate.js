const { validationResult, matchedData } = require('express-validator');
const { badRequest } = require('../services/errors');

// Runs the rules, then replaces the body with only the fields that the rules describe.
// Pass a function when the rules depend on the request.
const validate = (rules) => async (req, res, next) => {
  const chosen = typeof rules === 'function' ? rules(req) : rules;
  await Promise.all(chosen.map((rule) => rule.run(req)));
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const fields = {};
    for (const error of errors.array()) fields[error.path] ??= error.msg;
    throw badRequest('INVALID_INPUT', 'Please check the highlighted fields', fields);
  }
  req.body = matchedData(req, { locations: ['body'], includeOptionals: false });
  next();
};

module.exports = validate;
