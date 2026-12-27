const { body } = require('express-validator');
const { REGISTRATION_TYPES, TOKEN_PURPOSES } = require('../config/constants');
const { passwordProblem } = require('../services/passwordService');
const { cleanRegistrationNo, isRegistrationNo, emailOf, isStudentEmail, usesStudentDomain } = require('../services/studentIdService');

const text = (field, label, max = 100) =>
  body(field).isString().withMessage(`${label} is required`).bail().trim()
    .isLength({ min: 1, max }).withMessage(`${label} is required (at most ${max} characters)`);

const email = () =>
  body('email').isString().withMessage('Email is required').bail().trim().toLowerCase()
    .isEmail().withMessage('Enter a valid email');

/** For companies and supervisors. */
const notStudent = (chain) => chain.bail().custom((value) => !usesStudentDomain(value)).withMessage('This is a student email. Use a work email');

/** For a new password. Signing in accepts any text, so that older passwords keep working. */
const password = () =>
  body('password').isString().withMessage('Password is required').bail()
    .custom((value) => {
      const problem = passwordProblem(value);
      if (problem) throw new Error(problem);
      return true;
    });

const phone = (field = 'phone') =>
  body(field).isString().withMessage('Phone is required').bail().trim()
    .matches(/^\+?[0-9 ()-]{7,20}$/).withMessage('Enter a valid phone number');

const token = () => body('token').isString().isLength({ min: 64, max: 64 }).withMessage('This link is not valid');

const website = () =>
  body('website').optional({ values: 'falsy' }).isString().bail().trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true }).withMessage('Enter a full address, such as https://example.com');

const companyRegistration = () => [
  body('registrationType').isIn(REGISTRATION_TYPES).withMessage('Choose SECP or NTN'),
  body('registrationNo').isString().withMessage('Registration number is required').bail().trim()
    .matches(/^[A-Za-z0-9 -]{5,20}$/).withMessage('Use 5 to 20 letters, digits or dashes').bail()
    .custom((value) => value.replace(/[^A-Za-z0-9]/g, '').length >= 5).withMessage('Enter the full number')
];

module.exports = {
  notStudent, text, website, companyRegistration, email, phone,
  registerStudent: [
    body('registrationNo').isString().withMessage('Registration number is required').bail()
      .customSanitizer(cleanRegistrationNo)
      .custom(isRegistrationNo).withMessage('Enter it like FA23-BCS-101'),
    email().bail().custom((value, { req }) => {
      const number = req.body.registrationNo;
      const known = typeof number === 'string' && isRegistrationNo(number);
      if (known ? isStudentEmail(value, number) : usesStudentDomain(value)) return true;
      throw new Error(`Use your university email, such as ${emailOf(known ? number : 'FA23-BCS-101')}`);
    }),
    password()
  ],
  registerRecruiter: [
    notStudent(email()), password(), text('name', 'Your name'), text('designation', 'Designation'),
    phone(),
    text('companyName', 'Company name', 150), ...companyRegistration(), website()
  ],
  verifyEmail: [token(), body('password').isString().isLength({ min: 1, max: 200 }).withMessage('Password is required')],
  checkLink: [token(), body('purpose').isIn(TOKEN_PURPOSES)],
  renewLink: [token()],
  resend: [email()],
  resetPassword: [token(), password()],
  acceptInvite: [
    token(), password(), text('designation', 'Designation'),
    // Faculty supervisors send these two; an invited company contact sends a phone number.
    body('expertise').optional().isArray({ min: 1, max: 20 }).withMessage('Add at least one area of expertise'),
    body('expertise.*').optional().isString().bail().trim().isLength({ min: 1, max: 50 }).withMessage('Each area needs 1 to 50 characters'),
    body('maxInterns').optional().isInt({ min: 1, max: 50 }).withMessage('Enter a number from 1 to 50').toInt(),
    phone().optional()
  ],
  login: [
    email(),
    body('password').isString().isLength({ min: 1, max: 200 }).withMessage('Password is required')
  ]
};
