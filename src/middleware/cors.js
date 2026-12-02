const cors = require('cors');
const { AppError } = require('../errors/AppError');

function createCorsMiddleware(config) {
  const allowAll = config.corsOrigins.includes('*');
  const allowedSet = new Set(config.corsOrigins);

  return cors({
    origin(origin, callback) {
      // Allow requests without an Origin header (e.g. curl, server-to-server, same-origin GET)
      if (!origin || allowAll || allowedSet.has(origin)) {
        return callback(null, true);
      }
      return callback(new AppError('Origin is not allowed by CORS policy.', 403, 'CORS_FORBIDDEN'));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id', 'RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset', 'Retry-After'],
    credentials: false,
    maxAge: 86400,
    optionsSuccessStatus: 204,
  });
}

module.exports = {
  createCorsMiddleware,
};
