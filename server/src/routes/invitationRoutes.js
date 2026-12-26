const { Router } = require('express');
const controller = require('../controllers/officerController');
const rules = require('../validators/officerValidators');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

const router = Router();
router.use(authenticate, requireRole('officer'));

router.get('/', controller.listInvitations);
router.post('/', validate(rules.invite), controller.invite);

module.exports = router;
