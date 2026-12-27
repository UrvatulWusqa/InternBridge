const { body } = require('express-validator');
const { isDay } = require('../services/dateService');
const { tidyPlace, placeProblem } = require('../services/interviewPlace');

const time = (field) =>
  body(field).isString().withMessage('Choose a time').bail().matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Choose a time');
const details = [
  body('date').isString().withMessage('Choose a date').bail().custom(isDay).withMessage('Choose a date'), time('start'), time('end'),
  body('mode').isIn(['Video call', 'In person']).withMessage('Choose video call or in person'),
  body('locationOrLink').isString().withMessage('Enter the link or address').bail().trim().isLength({ min: 1, max: 1000 }).withMessage('Enter the link or address').bail()
    .customSanitizer((value, { req }) => tidyPlace(req.body.mode, value))
    .custom((value, { req }) => {
      const problem = placeProblem(req.body.mode, value);
      if (problem) throw new Error(problem);
      return true;
    })
];

module.exports = {
  schedule: [body('application').isMongoId().withMessage('Choose an applicant'), ...details],
  update: (req) => (req.body?.status === undefined ? details : [body('status').equals('Cancelled').withMessage('An interview can only be cancelled')])
};
