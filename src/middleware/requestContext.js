const crypto = require('crypto');

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

function createRequestContextMiddleware(config) {
  const silent = config.logLevel === 'silent' || (config.nodeEnv === 'test' && !process.env.LOG_LEVEL);

  return function requestContext(req, res, next) {
    const incomingId = req.get('X-Request-Id');
    const requestId =
      typeof incomingId === 'string' && SAFE_REQUEST_ID_PATTERN.test(incomingId)
        ? incomingId
        : crypto.randomUUID();

    req.id = requestId;
    res.setHeader('X-Request-Id', requestId);

    const startTime = process.hrtime.bigint();

    res.on('finish', () => {
      if (silent) return;

      const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
      const logEntry = {
        timestamp: new Date().toISOString(),
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        requestId,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        ip: req.ip,
      };

      if (config.isProduction) {
        console.log(JSON.stringify(logEntry));
      } else {
        console.log(
          `[${logEntry.timestamp}] ${logEntry.level.toUpperCase()} ${logEntry.method} ${logEntry.path} ${logEntry.statusCode} ${logEntry.durationMs}ms (reqId=${requestId})`
        );
      }
    });

    next();
  };
}

module.exports = {
  createRequestContextMiddleware,
};
