const { Router } = require('express');
const controller = require('../controllers/officerController');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadOne } = require('../middleware/upload');

const router = Router();
router.use(authenticate, requireRole('officer'));

router.get('/', controller.listStudents);
router.post('/import', uploadOne('file', 'csv'), controller.importStudents);

module.exports = router;
