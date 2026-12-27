const service = require('../services/internshipService');

// Each handler calls one service. "kind" is "logs" or "documents".
const reply = (work, status = 200) => async (req, res) => res.status(status).json({ data: await work(req) });

module.exports = {
  saveDocument: reply((req) => service.submitDocument(req.user, req.params.id, req.body)),
  upload: reply((req) => service.submitUpload(req.user, req.params.id, req.params.type, req.file)),
  reviewForm: reply((req) => service.reviewForm(req.user, req.params.id, req.params.type, req.body)),
  createLog: reply((req) => service.submitLog(req.user, req.params.id, req.body.week, req.file), 201),
  updateLog: reply((req) => service.changeLog(req.user, req.params.id, req.file)),
  review: (kind) => reply((req) => service.reviewWork(req.user, kind, req.params.id, req.body)),
  setCounts: (kind) => reply((req) => service.decideLate(req.user, kind, req.params.id, req.body.counts)),
  saveEvaluation: reply((req) => service.evaluate(req.user, req.params.id, req.body)),
  remind: reply((req) => service.remindCompany(req.user, req.params.id))
};
