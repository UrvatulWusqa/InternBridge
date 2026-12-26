const { body } = require('express-validator');
const { CATEGORIES, INTERNSHIP_MODES, REGISTRATION_TYPES } = require('../config/constants');
const { notStudent, text, phone, website, companyRegistration } = require('./authValidators');
const { isDay } = require('../services/dateService');

const day = (field, label) =>
  body(field).isString().withMessage(`${label} is required`).bail().custom(isDay).withMessage('Choose a valid date');
const number = (field, label, min, max) =>
  body(field).isInt({ min, max }).withMessage(`${label} must be from ${min} to ${max}`).toInt();
const oneOf = (field, values, message) => body(field).isIn(values).withMessage(message);
const flag = (field) => body(field).optional().isBoolean({ strict: true }).withMessage('Must be true or false');
const optionalText = (field, max) =>
  body(field).optional({ values: 'falsy' }).isString().bail().trim().isLength({ max }).withMessage(`Use at most ${max} characters`);
const emailField = (field) =>
  body(field).isString().withMessage('Email is required').bail().trim().toLowerCase().isEmail().withMessage('Enter a valid email');
const skills = (field, { min }) => [
  body(field).isArray({ min, max: 20 }).withMessage(min ? 'Add 1 to 20 skills' : 'Add at most 20 skills'),
  body(`${field}.*`).isString().bail().trim().isLength({ min: 1, max: 40 }).withMessage('Each skill needs 1 to 40 characters')
];

const mode = (field = 'mode') => oneOf(field, INTERNSHIP_MODES, 'Choose on-site, virtual or hybrid');
const hours = (field = 'hoursPerWeek') => number(field, 'Hours a week', 1, 60);

// A draft needs only a title. Whatever else is filled in must still be valid.
const unlessDraft = (chain) =>
  chain.if((value, { req }) => req.body.status !== 'Draft' || (value !== undefined && value !== null && value !== ''));
const vacancy = [
  text('title', 'Title'),
  oneOf('status', ['Draft', 'Open', 'Closed'], 'Choose a status'),
  ...[
    [body('category'), (c) => c.isIn(CATEGORIES).withMessage('Choose a category')],
    [body('description'), (c) => c.isString().bail().trim().isLength({ min: 1, max: 4000 }).withMessage('Describe the work in at most 4000 characters')],
    [body('mode'), (c) => c.isIn(INTERNSHIP_MODES).withMessage('Choose on-site, virtual or hybrid')],
    [body('seats'), (c) => c.isInt({ min: 1, max: 50 }).withMessage('Seats must be from 1 to 50').toInt()],
    [body('deadline'), (c) => c.isString().bail().custom(isDay).withMessage('Choose a valid date')],
    [body('requiredSkills'), (c) => c.isArray({ max: 20 }).withMessage('Add at most 20 skills')]
  ].map(([chain, rule]) => rule(unlessDraft(chain))),
  body('requiredSkills.*').isString().bail().trim().isLength({ min: 1, max: 40 }).withMessage('Each skill needs 1 to 40 characters'),
  flag('technicalWork')
];

const applicationStatus = [body('status').isString().withMessage('Choose a status'), flag('confirmExtraOffer')];
const offer = [
  day('offer.startDate', 'Start date'), day('offer.endDate', 'End date'), mode('offer.mode'), hours('offer.hoursPerWeek'),
  text('offer.siteSupervisor.name', 'Site supervisor'), text('offer.siteSupervisor.designation', 'Supervisor job title'),
  notStudent(emailField('offer.siteSupervisor.email'))
];

module.exports = {
  // Students and recruiters have different profile fields.
  profile: (req) => (req.user.role === 'student'
    ? [phone('contact'), oneOf('preferredField', CATEGORIES, 'Choose your preferred field'), ...skills('skills', { min: 1 })]
    : [text('name', 'Your name'), text('designation', 'Job title'), phone()]),
  vacancy,
  apply: [body('vacancy').isMongoId().withMessage('Choose a vacancy')],
  applicationStatus: (req) => (req.body?.status === 'Offered' ? [...applicationStatus, ...offer] : applicationStatus),
  selfArranged: [
    text('companyName', 'Company name', 150), website(), text('contactName', 'Contact person'), notStudent(emailField('contactEmail')),
    body('registrationType').if(body('registrationNo').notEmpty()).isIn(REGISTRATION_TYPES).withMessage('Choose SECP or NTN'),
    companyRegistration()[1].optional({ values: 'falsy' }),
    text('role', 'Your role'), mode(), day('startDate', 'Start date'), day('endDate', 'End date'), hours(),
    text('supervisorName', 'Site supervisor'), text('description', 'A description of the work', 2000)
  ],
  reviewPlacement: [
    oneOf('decision', ['Approve', 'Reject'], 'Choose a decision'), optionalText('comment', 1000), flag('isSummer'), flag('linkCompany'),
    body('facultySupervisor').optional({ values: 'falsy' }).isMongoId().withMessage('Choose a faculty supervisor'),
    body('registrationType').optional({ values: 'falsy' }).isIn(REGISTRATION_TYPES).withMessage('Choose SECP or NTN'),
    companyRegistration()[1].optional({ values: 'falsy' })
  ],
  supervisor: [body('facultySupervisor').isMongoId().withMessage('Choose a faculty supervisor')],
  officeChecks: [flag('consentReceived'), flag('registrationReceived')],
  internshipStatus: [body('status').isString().withMessage('Choose a status'), optionalText('comment', 1000)]
};
