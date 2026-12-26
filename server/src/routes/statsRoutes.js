const { Router } = require('express');
const controller = require('../controllers/extraController');
const { authenticate, requireRole } = require('../middleware/auth');

const router = Router();
router.get('/overview', authenticate, requireRole('officer'), controller.stats);

module.exports = router;
