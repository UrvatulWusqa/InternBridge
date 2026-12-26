const { Router } = require('express');
const controller = require('../controllers/extraController');
const rules = require('../validators/interviewValidators');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

router.get('/', requireRole('student', 'recruiter'), controller.listInterviews);
router.post('/', requireRole('recruiter'), validate(rules.schedule), controller.schedule);
router.patch('/:id', requireRole('recruiter'), validate(rules.update), controller.updateInterview);

module.exports = router;
