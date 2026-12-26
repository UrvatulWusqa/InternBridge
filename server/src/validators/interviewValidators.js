const { body } = require('express-validator');
const { isDay } = require('../services/dateService');

const time = (field) =>
  body(field).isString().withMessage('Choose a time').bail().matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Choose a time');
const details = [
  body('date').isString().withMessage('Choose a date').bail().custom(isDay).withMessage('Choose a date'), time('start'), time('end'),
  body('mode').isIn(['Video call', 'In person']).withMessage('Choose video call or in person'),
  body('locationOrLink').isString().withMessage('Enter the link or address').bail().trim().isLength({ min: 1, max: 300 }).withMessage('Enter the link or address')
];

module.exports = {
  schedule: [body('application').isMongoId().withMessage('Choose an applicant'), ...details],
  update: (req) => (req.body?.status === undefined ? details : [body('status').equals('Cancelled').withMessage('An interview can only be cancelled')])
};
