const path = require('path');
const fs = require('fs');
const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { env } = require('./config/env');
const { PROXY_HOPS } = require('./config/constants');
const errorHandler = require('./middleware/errorHandler');
const { notFound } = require('./services/errors');

const clientFolder = path.join(__dirname, '../../client/dist/client/browser');

function createApp() {
  const app = express();
  if (env.isProduction) app.set('trust proxy', PROXY_HOPS);

  // The page shows uploaded PDFs in a frame, from memory ("blob:"). No other site can be framed.
  app.use(helmet({ contentSecurityPolicy: { directives: { frameSrc: ["'self'", 'blob:'] } } }));
  app.use('/api', cors({ origin: env.appUrl }));
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({
      data: {
        status: connected ? 'ok' : 'database unavailable',
        // Shows which commit is live, and how many proxies PROXY_HOPS has to count.
        version: process.env.RENDER_GIT_COMMIT?.slice(0, 7),
        proxies: (req.headers['x-forwarded-for'] || '').split(',').filter(Boolean).length
      }
    });
  });
  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/eligible-students', require('./routes/eligibleStudentRoutes'));
  app.use('/api/invitations', require('./routes/invitationRoutes'));
  app.use('/api/companies', require('./routes/companyRoutes'));
  app.use('/api/profile', require('./routes/profileRoutes'));
  app.use('/api/faculty', require('./routes/facultyRoutes'));
  app.use('/api/vacancies', require('./routes/vacancyRoutes'));
  app.use('/api/applications', require('./routes/applicationRoutes'));
  app.use('/api/internships', require('./routes/internshipRoutes'));
  app.use('/api/logs', require('./routes/workRoutes')('logs'));
  app.use('/api/documents', require('./routes/workRoutes')('documents'));
  app.use('/api/interviews', require('./routes/interviewRoutes'));
  app.use('/api/notifications', require('./routes/notificationRoutes'));
  app.use('/api/stats', require('./routes/statsRoutes'));
  app.use('/api/templates', require('./routes/templateRoutes'));
  app.use('/api/files', require('./routes/fileRoutes'));
  app.use('/api', () => { throw notFound('This address does not exist'); });

  // Angular handles its own routes, so any other page address gets index.html.
  if (fs.existsSync(clientFolder)) {
    app.use(express.static(clientFolder));
    app.get('/{*page}', (req, res, next) => {
      if (path.extname(req.path)) return next(notFound());
      res.sendFile(path.join(clientFolder, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}

module.exports = createApp;
