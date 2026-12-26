const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { env } = require('../config/env');

// Tests send many requests at once, so limits are off there unless a test turns them on.
const testSwitch = { enabled: false };

const limiter = (options) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.isTest && !testSwitch.enabled,
    handler: (req, res) =>
      res.status(429).json({
        error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please try again in 15 minutes', fields: {} }
      }),
    ...options
  });

// Counts failed logins for one email from one address, so classmates on the same network are not locked out.
const loginLimiter = limiter({
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email).toLowerCase()}`
});
const loginIpLimiter = limiter({ limit: 100, skipSuccessfulRequests: true });
const publicFormLimiter = limiter({ limit: 100 });
// Opening a link only looks something up, and a whole class may share one address.
const linkLimiter = limiter({ limit: 300 });
// For one mailbox or link from one address, so students on the same network do not block each other.
const emailLimiter = [publicFormLimiter, limiter({
  limit: 5, keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email ?? req.body?.token).trim().toLowerCase()}`
})];

module.exports = { loginLimiter, loginIpLimiter, publicFormLimiter, linkLimiter, emailLimiter, testSwitch };
