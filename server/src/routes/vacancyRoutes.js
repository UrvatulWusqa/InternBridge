const { Router } = require('express');
const controller = require('../controllers/placementController');
const rules = require('../validators/placementValidators');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

const router = Router();
router.use(authenticate);

router.get('/', requireRole('student', 'recruiter'), controller.listVacancies);
router.post('/', requireRole('recruiter'), validate(rules.vacancy), controller.createVacancy);
router.get('/:id', requireRole('student', 'recruiter'), controller.getVacancy);
router.put('/:id', requireRole('recruiter'), validate(rules.vacancy), controller.updateVacancy);
router.delete('/:id', requireRole('recruiter'), controller.deleteVacancy);

module.exports = router;
