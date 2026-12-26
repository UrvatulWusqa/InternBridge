const { Router } = require('express');
const controller = require('../controllers/fileController');
const { authenticate } = require('../middleware/auth');

const router = Router();
router.get('/:id', authenticate, controller.download);

module.exports = router;
