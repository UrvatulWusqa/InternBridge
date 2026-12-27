const { Router } = require('express');
const controller = require('../controllers/templateController');
const { uploadOne } = require('../middleware/upload');
const { authenticate, requireRole } = require('../middleware/auth');

const router = Router();
router.use(authenticate);
router.get('/', controller.list);
router.post('/:key', requireRole('officer'), uploadOne('file', 'docx'), controller.save);

module.exports = router;
