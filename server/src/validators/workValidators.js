const { body } = require('express-validator');
const { fields, optional, ACTIVITIES } = require('../config/documents');

const MAX = 4000;
const flag = (field) => body(field).optional().isBoolean({ strict: true }).withMessage('Must be true or false');
const written = (field, required) => {
  const chain = required ? body(field) : body(field).optional({ values: 'falsy' });
  return chain.isString().withMessage('Fill this in').bail().trim().isLength({ min: required ? 1 : 0 }).withMessage('Fill this in')
    .isLength({ max: MAX }).withMessage(`Use at most ${MAX} characters`);
};

module.exports = {
  // A draft may be incomplete, so its fields are optional.
  document: (req) => {
    const { type, draft } = req.body ?? {};
    const names = Object.hasOwn(fields, type) ? fields[type] : [];
    return [
      body('type').isIn(Object.keys(fields)).withMessage('Choose a document'),
      body('number').optional().isInt({ min: 1, max: 60 }).toInt(), flag('draft'),
      ...names.map((name) => written(`content.${name}`, draft !== true && !optional.includes(name))),
      ...(type === 'proposal' ? [
        (draft === true ? body('content.activities').optional() : body('content.activities')).isArray({ min: draft === true ? 0 : 1, max: ACTIVITIES.length }).withMessage('Choose at least one activity'),
        body('content.activities.*').isIn(ACTIVITIES).withMessage('Choose activities from the list')
      ] : [])
    ];
  },
  log: (req) => {
    const draft = req.body?.draft === true;
    const hours = draft ? body('hours').optional({ values: 'null' }) : body('hours');
    return [
      ...(req.method === 'POST' ? [body('week').isInt({ min: 1, max: 200 }).withMessage('Choose a week').toInt()] : []),
      flag('draft'), written('tasks', !draft),
      hours.isFloat({ min: 0, max: 100 }).withMessage('Hours must be from 0 to 100').toFloat()
    ];
  },
  review: [
    body('decision').isIn(['Approved', 'Changes asked']).withMessage('Choose a decision'),
    body('comment').optional({ values: 'falsy' }).isString().bail().trim().isLength({ max: 1000 }).withMessage('Use at most 1000 characters')
  ],
  counts: [body('counts').isBoolean({ strict: true }).withMessage('Choose whether it counts')],
  // The marks themselves are checked against config/marking.js by the marking service.
  evaluation: [
    body('scores').isObject().withMessage('Enter the marks'), flag('draft'), flag('confirmed'),
    body('type').optional().isString(),
    body('comments').optional({ values: 'falsy' }).isString().bail().trim().isLength({ max: 2000 }).withMessage('Use at most 2000 characters')
  ]
};
