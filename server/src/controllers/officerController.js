const eligibleStudentService = require('../services/eligibleStudentService');
const invitationService = require('../services/invitationService');

const importStudents = async (req, res) =>
  res.json({ data: await eligibleStudentService.importStudents(req.file.buffer) });

const listStudents = async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 1000);
  res.json({ data: await eligibleStudentService.listStudents({ search, page }) });
};

const invite = async (req, res) => res.status(201).json({ data: await invitationService.inviteFaculty(req.body) });
const listInvitations = async (req, res) => res.json({ data: await invitationService.listInvitations() });

module.exports = { importStudents, listStudents, invite, listInvitations };
