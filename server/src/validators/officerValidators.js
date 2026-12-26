const { body } = require('express-validator');
const { notStudent, text, email, website, companyRegistration } = require('./authValidators');

const optionalText = (field, max) =>
  body(field).optional({ values: 'falsy' }).isString().bail().trim()
    .isLength({ max }).withMessage(`Use at most ${max} characters`);

module.exports = {
  invite: [notStudent(email()), text('name', 'Name')],
  updateCompany: [text('name', 'Company name', 150), ...companyRegistration(), website(), optionalText('reply', 1000)],
  reviewCompany: [
    body('status').isString().withMessage('Choose a decision'),
    optionalText('comment', 1000),
    body('confirmPermanent').optional().isBoolean({ strict: true }).withMessage('Must be true or false')
  ]
};
