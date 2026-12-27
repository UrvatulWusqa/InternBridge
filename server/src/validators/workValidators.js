const { body } = require('express-validator');
const { progressFields } = require('../config/documents');

const MAX = 4000;
const flag = (field) => body(field).optional().isBoolean({ strict: true }).withMessage('Must be true or false');
const written = (field, required) => {
  const chain = required ? body(field) : body(field).optional({ values: 'falsy' });
  return chain.isString().withMessage('Fill this in').bail().trim().isLength({ min: required ? 1 : 0 }).withMessage('Fill this in')
    .isLength({ max: MAX }).withMessage(`Use at most ${MAX} characters`);
};

const review = [
  body('decision').isIn(['Approved', 'Changes asked']).withMessage('Choose a decision'),
  body('comment').optional({ values: 'falsy' }).isString().bail().trim().isLength({ max: 1000 }).withMessage('Use at most 1000 characters')
];

module.exports = {
  // Only progress reports are written online. A draft may be incomplete, so its fields are optional.
  document: (req) => [
    body('type').equals('progress').withMessage('Upload this document as a PDF'),
    body('number').optional().isInt({ min: 1, max: 60 }).toInt(), flag('draft'),
    ...progressFields.map((name) => written(`content.${name}`, req.body?.draft !== true))
  ],
  log: [body('week').isInt({ min: 1, max: 200 }).withMessage('Choose a week').toInt()],
  review,
  formReview: [...review, body('file').isString().bail().isMongoId().withMessage('Open the form first')],
  counts: [body('counts').isBoolean({ strict: true }).withMessage('Choose whether it counts')],
  // The marks themselves are checked against config/marking.js by the marking service.
  evaluation: [
    body('scores').isObject().withMessage('Enter the marks'), flag('draft'), flag('confirmed'),
    body('type').optional().isString(),
    body('comments').optional({ values: 'falsy' }).isString().bail().trim().isLength({ max: 2000 }).withMessage('Use at most 2000 characters')
  ]
};
