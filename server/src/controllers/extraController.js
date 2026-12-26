const interviewService = require('../services/interviewService');
const notificationService = require('../services/notificationService');
const statsService = require('../services/statsService');

const reply = (work, status = 200) => async (req, res) => res.status(status).json({ data: await work(req) });

module.exports = {
  listInterviews: reply((req) => interviewService.listInterviews(req.user)),
  schedule: reply((req) => interviewService.schedule(req.user, req.body), 201),
  updateInterview: reply((req) => interviewService.updateInterview(req.user, req.params.id, req.body)),
  listNotifications: reply((req) => notificationService.listNotifications(req.user)),
  markRead: reply((req) => notificationService.markRead(req.user, req.params.id)),
  markAllRead: reply((req) => notificationService.markAllRead(req.user)),
  stats: reply((req) => statsService.overview(req.query.term))
};
