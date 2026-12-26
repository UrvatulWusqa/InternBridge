const User = require('../models/User');
const Company = require('../models/Company');
const RecruiterProfile = require('../models/RecruiterProfile');
const companyService = require('./companyService');
const { badRequest, conflict } = require('./errors');

/**
 * Finds or creates the company of a self-arranged placement that the officer is approving.
 * Returns the company, and the invited person when a new account was made.
 */
async function approveHost(officer, host, { registrationType, registrationNo, linkCompany }, session) {
  if (!registrationType || !registrationNo) {
    throw badRequest('INVALID_INPUT', 'Add the company number first', { registrationNo: 'Enter the SECP or NTN number' });
  }
  const registration = { registrationType, registrationNo: companyService.normaliseRegistrationNo(registrationNo) };

  const existing = await Company.findOne(registration).session(session);
  if (existing) {
    if (existing.status !== 'Approved') {
      throw conflict('COMPANY_NOT_APPROVED', `${existing.name} has this number, and its status is "${existing.status}". Review that company first`);
    }
    // The officer has to confirm that it really is the same company.
    if (linkCompany !== true) {
      throw conflict('CONFIRM_LINK', `${existing.name} already has an account with this number. Its account will evaluate the student`);
    }
    return { company: existing };
  }

  const account = await User.findOne({ email: host.contactEmail }).session(session);
  if (account) {
    const profile = await RecruiterProfile.findOne({ user: account._id }).populate('company', 'name').session(session);
    throw conflict('EMAIL_EXISTS', profile?.company
      ? `${host.contactEmail} already has an account for ${profile.company.name}. Enter that company's number to use it`
      : `${host.contactEmail} belongs to another InternBridge account, so it cannot be the company contact`);
  }

  const [company] = await Company.create(
    [{ name: host.companyName, website: host.website, ...registration, status: 'Pending review' }], { session });
  const approved = await companyService.changeStatus(company, 'Approved',
    { actor: 'officer', by: officer._id, comment: 'Host of a self-arranged internship', session });
  const [user] = await User.create([{ email: host.contactEmail, role: 'recruiter' }], { session });
  await RecruiterProfile.create([{ user: user._id, company: company._id, name: host.contactName, invited: true }], { session });
  return { company: approved, invited: user };
}

module.exports = { approveHost };
