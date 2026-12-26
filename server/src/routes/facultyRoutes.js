const { Router } = require('express');
const controller = require('../controllers/placementController');
const { authenticate, requireRole } = require('../middleware/auth');

const router = Router();
router.get('/', authenticate, requireRole('officer'), controller.listSupervisors);

module.exports = router;
