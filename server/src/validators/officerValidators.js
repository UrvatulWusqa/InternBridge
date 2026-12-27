const { body } = require('express-validator');
const { COMPANY_CHECKS } = require('../config/constants');
const { notStudent, text, email, phone, website, companyRegistration } = require('./authValidators');

const optionalText = (field, max) =>
  body(field).optional({ values: 'falsy' }).isString().bail().trim()
    .isLength({ max }).withMessage(`Use at most ${max} characters`);

module.exports = {
  invite: [notStudent(email()), text('name', 'Name')],
  updateCompany: [text('name', 'Company name', 150), ...companyRegistration(), website(), optionalText('reply', 1000)],
  // Everything is optional here, because the service knows what the officer asked for.
  replyToRequest: [
    ...[text('name', 'Company name', 150), text('contactName', 'Name'), text('designation', 'Job title'), phone(), ...companyRegistration()]
      .map((rule) => rule.optional({ values: 'falsy' })),
    website(), optionalText('other', 1000), optionalText('message', 1000)
  ],
  reviewCompany: [
    body('status').isString().withMessage('Choose a decision'),
    optionalText('comment', 1000),
    body('items').optional().isArray({ max: 10 }).withMessage('Choose items from the list'),
    body('checks').optional().isArray({ max: COMPANY_CHECKS.length }).withMessage('Choose checks from the list'),
    body('checks.*').isIn(COMPANY_CHECKS).withMessage('Choose checks from the list'),
    body('confirmPermanent').optional().isBoolean({ strict: true }).withMessage('Must be true or false')
  ]
};
