const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const { unauthorized, forbidden } = require('../services/errors');

// Check 1: the token is valid and the account is still active.
async function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized('Please sign in');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized('Your login has expired. Please sign in again');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.active || !user.emailVerified) throw unauthorized('This account is not active');
  if (payload.iat < user.passwordChangedAt) throw unauthorized('Your password was changed. Please sign in again');
  req.user = user;
  next();
}

// Check 2: the role may use this endpoint. Ownership (check 3) happens in the services.
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden('Your role cannot do this');
  next();
};

module.exports = { authenticate, requireRole };
