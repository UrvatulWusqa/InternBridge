const { Router } = require('express');
const controller = require('../controllers/workController');
const rules = require('../validators/workValidators');
const { uploadOne } = require('../middleware/upload');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

// Changes to one log or one document. New ones are created below /internships/:id.
module.exports = (kind) => {
  const router = Router();
  router.use(authenticate);
  if (kind === 'logs') router.put('/:id', requireRole('student'), uploadOne('file', 'pdf'), controller.updateLog);
  router.post('/:id/review', requireRole('faculty', ...(kind === 'documents' ? ['recruiter'] : [])), validate(rules.review), controller.review(kind));
  return router;
};
