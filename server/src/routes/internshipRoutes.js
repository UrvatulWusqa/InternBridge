const { Router } = require('express');
const controller = require('../controllers/placementController');
const rules = require('../validators/placementValidators');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

router.get('/', controller.listInternships);
router.post('/self-arranged', requireRole('student'), validate(rules.selfArranged), controller.requestSelfArranged);
router.get('/:id', controller.getInternship);
router.post('/:id/review', requireRole('officer'), validate(rules.reviewPlacement), controller.reviewPlacement);
router.patch('/:id/supervisor', requireRole('officer'), validate(rules.supervisor), controller.assignSupervisor);
router.patch('/:id/office-checks', requireRole('officer'), validate(rules.officeChecks), controller.updateOfficeChecks);
router.post('/:id/agreement/accept', requireRole('student', 'faculty', 'officer'), controller.acceptAgreement);
router.patch('/:id/status', requireRole('officer'), validate(rules.internshipStatus), controller.updateInternshipStatus);

module.exports = router;
