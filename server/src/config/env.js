const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env'), quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';

const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  appUrl: (process.env.APP_URL || 'http://localhost:4200').replace(/\/+$/, ''),
  brevoApiKey: process.env.BREVO_API_KEY,
  emailFrom: process.env.EMAIL_FROM,
  emailTokenHours: Number(process.env.EMAIL_TOKEN_HOURS) || 24,
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 10
};

// Stop at once with a clear message instead of failing later on a request.
function checkEnv() {
  const required = { MONGODB_URI: env.mongoUri, JWT_SECRET: env.jwtSecret };
  if (env.isProduction) {
    Object.assign(required, {
      APP_URL: process.env.APP_URL,
      BREVO_API_KEY: env.brevoApiKey,
      EMAIL_FROM: env.emailFrom
    });
  }
  const missing = Object.keys(required).filter((name) => !required[name]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  if (env.jwtSecret.length < 32) throw new Error('JWT_SECRET must have at least 32 characters');
}

module.exports = { env, checkEnv };
