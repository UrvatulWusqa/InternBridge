const { Router } = require('express');
const controller = require('../controllers/placementController');
const rules = require('../validators/placementValidators');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

const router = Router();
router.use(authenticate, requireRole('student', 'recruiter'));

router.get('/', controller.listApplications);
router.post('/', requireRole('student'), validate(rules.apply), controller.apply);
router.get('/:id', controller.getApplication);
router.patch('/:id/status', validate(rules.applicationStatus), controller.updateApplication);

module.exports = router;
