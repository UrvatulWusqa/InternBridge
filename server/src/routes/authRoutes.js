const { Router } = require('express');
const controller = require('../controllers/authController');
const rules = require('../validators/authValidators');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { uploadOne } = require('../middleware/upload');
const { loginLimiter, loginIpLimiter, publicFormLimiter, linkLimiter, emailLimiter } = require('../middleware/rateLimits');

const router = Router();

router.post('/register/student', publicFormLimiter, validate(rules.registerStudent), controller.registerStudent);
router.post('/register/recruiter', publicFormLimiter, uploadOne('document', 'pdf'),
  validate(rules.registerRecruiter), controller.registerRecruiter);
router.post('/verify-email', publicFormLimiter, validate(rules.verifyEmail), controller.verifyEmail);
router.post('/check-link', linkLimiter, validate(rules.checkLink), controller.checkLink);
router.post('/renew-link', emailLimiter, validate(rules.renewLink), controller.resendFromLink);
router.post('/resend-verification', emailLimiter, validate(rules.resend), controller.resendVerification);
router.post('/forgot-password', emailLimiter, validate(rules.resend), controller.forgotPassword);
router.post('/reset-password', publicFormLimiter, validate(rules.resetPassword), controller.resetPassword);
router.post('/accept-invite', publicFormLimiter, validate(rules.acceptInvite), controller.acceptInvite);
router.post('/login', loginIpLimiter, loginLimiter, validate(rules.login), controller.login);
router.get('/me', authenticate, controller.me);

module.exports = router;
