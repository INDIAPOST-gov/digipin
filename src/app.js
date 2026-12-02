const express = require('express');
const { loadConfig } = require('./config');
const { createSecurityHeadersMiddleware } = require('./middleware/securityHeaders');
const { createCorsMiddleware } = require('./middleware/cors');
const { createRateLimiter } = require('./middleware/rateLimiter');
const { createRequestContextMiddleware } = require('./middleware/requestContext');
const { notFoundHandler, createErrorHandler } = require('./middleware/errorHandler');
const digipinRoutes = require('./routes/digipin.routes');
const { createDocsRouter } = require('./routes/docs.routes');
const { getHealth, getReady } = require('./controllers/health.controller');

function createApp(configOverrides = {}) {
  const config = loadConfig(configOverrides);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  const rateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxRequests,
    maxEntries: config.rateLimitMaxEntries,
  });

  app.use(createRequestContextMiddleware(config));
  app.use(createSecurityHeadersMiddleware(config));
  app.use(createCorsMiddleware(config));
  app.use(rateLimiter);
  app.use(express.json({ limit: config.jsonBodyLimit, strict: true }));

  // Operational health & readiness probes
  app.get('/health', getHealth);
  app.get('/ready', getReady);

  // DIGIPIN API routes
  app.use('/api/digipin', digipinRoutes);

  // Documentation and compliance pages
  app.use(createDocsRouter(config));

  // Centralized 404 & error handling
  app.use(notFoundHandler);
  app.use(createErrorHandler(config));

  app.locals.config = config;
  app.locals.rateLimiter = rateLimiter;

  return app;
}

const app = createApp();
app.createApp = createApp;

module.exports = app;
