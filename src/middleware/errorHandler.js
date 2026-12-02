const { AppError, NotFoundError } = require('../errors/AppError');

function notFoundHandler(req, res, next) {
  next(new NotFoundError(`Endpoint ${req.method} ${req.path} not found.`, 'ROUTE_NOT_FOUND'));
}

function createErrorHandler(config) {
  const silent = config.logLevel === 'silent' || (config.nodeEnv === 'test' && !process.env.LOG_LEVEL);

  // Express 5 recognizes 4-argument functions as error-handling middleware
  return function errorHandler(err, req, res, _next) {
    let statusCode = 500;
    let code = 'INTERNAL_ERROR';
    let message = 'Internal server error';

    if (err instanceof AppError) {
      statusCode = err.statusCode;
      code = err.code;
      message = err.message;
      if (err.retryAfterSeconds) {
        res.setHeader('Retry-After', String(err.retryAfterSeconds));
      }
    } else if (err && err.type === 'entity.parse.failed') {
      statusCode = 400;
      code = 'INVALID_JSON';
      message = 'Malformed JSON request body.';
    } else if (err && err.type === 'entity.too.large') {
      statusCode = 413;
      code = 'PAYLOAD_TOO_LARGE';
      message = 'Request payload exceeds the maximum allowed size.';
    } else if (err && err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
      statusCode = err.statusCode;
      code = 'BAD_REQUEST';
      message = err.message || 'Bad request';
    } else if (!config.isProduction && err && err.message) {
      message = err.message;
    }

    if (!silent && statusCode >= 500) {
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'error',
          requestId: req.id,
          code,
          message: err && err.message,
          stack: config.isProduction ? undefined : err && err.stack,
        })
      );
    }

    if (res.headersSent) {
      return;
    }

    const payload = {
      error: message,
      code,
    };
    if (req.id) {
      payload.requestId = req.id;
    }

    res.status(statusCode).json(payload);
  };
}

module.exports = {
  notFoundHandler,
  createErrorHandler,
};
