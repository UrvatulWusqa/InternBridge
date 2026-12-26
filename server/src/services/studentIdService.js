const { STUDENT_EMAIL_DOMAIN } = require('../config/constants');

const cleanRegistrationNo = (value) => value.toUpperCase().replace(/\s+/g, '');
/** For example FA23-BCS-101: intake, program and roll number. */
const isRegistrationNo = (value) => /^[A-Z]{2}\d{2}-[A-Z]{2,5}-\d{3}$/.test(value);
/** The university makes the email from the registration number, so the two must belong together. */
const emailOf = (registrationNo) => `${registrationNo}@${STUDENT_EMAIL_DOMAIN}`;
const isStudentEmail = (email, registrationNo) => email.toLowerCase() === emailOf(registrationNo).toLowerCase();

/** Companies and supervisors may not take the address of a student. */
const usesStudentDomain = (email) => email.toLowerCase().endsWith(`@${STUDENT_EMAIL_DOMAIN}`);

module.exports = { usesStudentDomain, cleanRegistrationNo, isRegistrationNo, emailOf, isStudentEmail };
