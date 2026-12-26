const { Router } = require('express');
const controller = require('../controllers/placementController');
const rules = require('../validators/placementValidators');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadOne } = require('../middleware/upload');

const router = Router();
router.use(authenticate, requireRole('student', 'recruiter'));

router.get('/', controller.getProfile);
router.put('/', validate(rules.profile), controller.updateProfile);
router.post('/cv', requireRole('student'), uploadOne('cv', 'pdf'), controller.uploadCv);

module.exports = router;
