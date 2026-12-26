const { Router } = require('express');
const controller = require('../controllers/extraController');
const { authenticate } = require('../middleware/auth');

// Everyone may read their own notifications. The service looks only at the signed-in person.
const router = Router();
router.use(authenticate);
router.get('/', controller.listNotifications);
router.patch('/read', controller.markAllRead);
router.patch('/:id/read', controller.markRead);

module.exports = router;
