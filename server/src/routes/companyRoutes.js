const { Router } = require('express');
const controller = require('../controllers/companyController');
const rules = require('../validators/officerValidators');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadOne } = require('../middleware/upload');

const router = Router();
router.use(authenticate);

router.get('/', requireRole('officer', 'recruiter'), controller.list);
router.get('/:id', requireRole('officer', 'recruiter'), controller.get);
router.put('/:id', requireRole('recruiter'), uploadOne('document', 'pdf', { required: false }),
  validate(rules.updateCompany), controller.update);
router.post('/:id/review', requireRole('officer'), validate(rules.reviewCompany), controller.review);

module.exports = router;
