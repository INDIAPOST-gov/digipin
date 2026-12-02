const path = require('path');

function parsePositiveInt(value, fallback, name) {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid environment variable ${name}: expected a positive integer, got "${value}"`);
  }
  return parsed;
}

function parseBoolean(value, fallback) {
  if (value === undefined || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes'].includes(normalized)) return true;
  if (['false', '0', 'no'].includes(normalized)) return false;
  return fallback;
}

function parseCorsOrigins(value) {
  if (!value || value.trim() === '') {
    return ['*'];
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function parseTrustProxy(value) {
  if (value === undefined || value === '') return false;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  const asNum = Number(value);
  if (Number.isInteger(asNum) && asNum >= 0) return asNum;
  return value;
}

function loadConfig(overrides = {}) {
  const env = { ...process.env, ...overrides };
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  const config = {
    nodeEnv,
    isProduction,
    port: parsePositiveInt(env.PORT, 5000, 'PORT'),
    host: env.HOST || '0.0.0.0',
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    corsOrigins: parseCorsOrigins(env.CORS_ORIGINS),
    jsonBodyLimit: env.JSON_BODY_LIMIT || '16kb',
    rateLimitWindowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 60_000, 'RATE_LIMIT_WINDOW_MS'),
    rateLimitMaxRequests: parsePositiveInt(env.RATE_LIMIT_MAX_REQUESTS, 120, 'RATE_LIMIT_MAX_REQUESTS'),
    rateLimitMaxEntries: parsePositiveInt(env.RATE_LIMIT_MAX_ENTRIES, 10_000, 'RATE_LIMIT_MAX_ENTRIES'),
    enableApiDocs: parseBoolean(env.ENABLE_API_DOCS, true),
    enableHsts: parseBoolean(env.ENABLE_HSTS, isProduction),
    logLevel: env.LOG_LEVEL || (isProduction ? 'info' : 'debug'),
    serverTimeoutMs: parsePositiveInt(env.SERVER_TIMEOUT_MS, 15_000, 'SERVER_TIMEOUT_MS'),
    headersTimeoutMs: parsePositiveInt(env.HEADERS_TIMEOUT_MS, 10_000, 'HEADERS_TIMEOUT_MS'),
    keepAliveTimeoutMs: parsePositiveInt(env.KEEP_ALIVE_TIMEOUT_MS, 5_000, 'KEEP_ALIVE_TIMEOUT_MS'),
    shutdownTimeoutMs: parsePositiveInt(env.SHUTDOWN_TIMEOUT_MS, 10_000, 'SHUTDOWN_TIMEOUT_MS'),
    docsDir: path.resolve(__dirname, '../../docs'),
    swaggerPath: path.resolve(__dirname, '../../swagger.yaml'),
  };

  return Object.freeze(config);
}

module.exports = {
  loadConfig,
};
