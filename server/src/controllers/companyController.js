const companyService = require('../services/companyService');
const transitions = require('../config/transitions');

const list = async (req, res) => {
  // Ignore anything that is not a real status, including objects from the query string.
  const { status } = req.query;
  const filter = typeof status === 'string' && Object.hasOwn(transitions.company, status) ? status : undefined;
  res.json({ data: await companyService.listCompanies(req.user, filter) });
};
const get = async (req, res) => res.json({ data: await companyService.getCompany(req.user, req.params.id) });
const update = async (req, res) =>
  res.json({ data: await companyService.updateCompany(req.user, req.params.id, req.body, req.file) });
const reply = async (req, res) =>
  res.json({ data: await companyService.replyToRequest(req.user, req.params.id, req.body, req.files) });
const review = async (req, res) =>
  res.json({ data: await companyService.reviewCompany(req.user, req.params.id, req.body) });

module.exports = { list, get, update, reply, review };
