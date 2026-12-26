const mongoose = require('mongoose');
const profileService = require('../services/profileService');
const vacancyService = require('../services/vacancyService');
const applicationService = require('../services/applicationService');
const internshipService = require('../services/internshipService');
const transitions = require('../config/transitions');
const { INTERNSHIP_MODES } = require('../config/constants');

// Each handler reads the request, calls one service and sends the reply.
const reply = (work, status = 200) => async (req, res) => res.status(status).json({ data: await work(req) });

// Query values that are not expected are ignored, including objects such as ?mode[$ne]=x.
const pick = (value, allowed) => (allowed.includes(value) ? value : undefined);
const id = (value) => (typeof value === 'string' && mongoose.isValidObjectId(value) ? value : undefined);

module.exports = {
  getProfile: reply((req) => profileService.getProfile(req.user)),
  updateProfile: reply((req) => profileService.updateProfile(req.user, req.body)),
  uploadCv: reply((req) => profileService.replaceCv(req.user, req.file)),

  listVacancies: reply((req) => vacancyService.listVacancies(req.user, {
    search: typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '',
    mode: pick(req.query.mode, INTERNSHIP_MODES),
    sort: pick(req.query.sort, ['match', 'closing', 'newest'])
  })),
  getVacancy: reply((req) => vacancyService.getVacancy(req.user, req.params.id)),
  createVacancy: reply((req) => vacancyService.createVacancy(req.user, req.body), 201),
  updateVacancy: reply((req) => vacancyService.updateVacancy(req.user, req.params.id, req.body)),
  deleteVacancy: reply(async (req) => {
    await vacancyService.deleteVacancy(req.user, req.params.id);
    return { deleted: true };
  }),

  listApplications: reply((req) => applicationService.listApplications(req.user, { vacancy: id(req.query.vacancy) })),
  getApplication: reply((req) => applicationService.getApplication(req.user, req.params.id)),
  apply: reply((req) => applicationService.apply(req.user, req.body.vacancy), 201),
  updateApplication: reply((req) => applicationService.updateStatus(req.user, req.params.id, req.body)),

  listInternships: reply((req) => internshipService.listInternships(req.user, {
    status: pick(req.query.status, Object.keys(transitions.internship))
  })),
  getInternship: reply((req) => internshipService.getInternship(req.user, req.params.id)),
  requestSelfArranged: reply((req) => internshipService.requestSelfArranged(req.user, req.body), 201),
  reviewPlacement: reply((req) => internshipService.reviewPlacement(req.user, req.params.id, req.body)),
  assignSupervisor: reply((req) => internshipService.assignSupervisor(req.user, req.params.id, req.body.facultySupervisor)),
  updateOfficeChecks: reply((req) => internshipService.updateOfficeChecks(req.user, req.params.id, req.body)),
  acceptAgreement: reply((req) => internshipService.acceptAgreement(req.user, req.params.id, req.body?.notEnrolled)),
  updateInternshipStatus: reply((req) => internshipService.updateStatus(req.user, req.params.id, req.body)),
  listSupervisors: reply((req) => internshipService.suggestSupervisors(id(req.query.internship)))
};
