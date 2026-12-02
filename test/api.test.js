const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Duplex } = require('node:stream');
const { createApp } = require('../src/app');

function createMockSocket(remoteAddress = '127.0.0.1') {
  const chunks = [];
  const socket = new Duplex({
    read() {},
    write(chunk, encoding, callback) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      callback();
    },
  });
  socket.remoteAddress = remoteAddress;
  socket.encrypted = false;
  socket.destroy = () => socket;
  return { socket, chunks };
}

function injectRequest(app, { method = 'GET', path = '/', headers = {}, body, remoteAddress = '127.0.0.1' }) {
  return new Promise((resolve, reject) => {
    const { socket } = createMockSocket(remoteAddress);
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = path;

    const normalizedHeaders = {};
    for (const [k, v] of Object.entries(headers)) {
      normalizedHeaders[k.toLowerCase()] = v;
    }

    let rawBody = null;
    if (body !== undefined) {
      rawBody = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
      if (!normalizedHeaders['content-length']) {
        normalizedHeaders['content-length'] = String(rawBody.length);
      }
    }
    req.headers = normalizedHeaders;

    const res = new http.ServerResponse(req);
    const bodyChunks = [];
    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);

    res.assignSocket(socket);

    res.write = (chunk, encoding, cb) => {
      if (chunk) {
        bodyChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      return originalWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk && typeof chunk !== 'function') {
        bodyChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      const result = originalEnd(chunk, encoding, cb);
      const rawText = Buffer.concat(bodyChunks).toString('utf8');
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        text: rawText,
        json() {
          return JSON.parse(rawText);
        },
      });
      return result;
    };

    res.on('error', reject);

    app(req, res);

    // Feed request body asynchronously after Express attaches stream listeners
    queueMicrotask(() => {
      if (rawBody !== null) {
        req.push(rawBody);
      }
      req.push(null);
    });
  });
}

function createTestApp(configOverrides = {}) {
  return createApp({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    ...configOverrides,
  });
}

describe('DIGIPIN API Integration & Security', () => {
  const activeApps = [];

  afterEach(() => {
    while (activeApps.length > 0) {
      const app = activeApps.pop();
      if (app.locals.rateLimiter && typeof app.locals.rateLimiter.destroy === 'function') {
        app.locals.rateLimiter.destroy();
      }
    }
  });

  it('serves /health and /ready probes', async () => {
    const app = createTestApp();
    activeApps.push(app);

    const healthRes = await injectRequest(app, { path: '/health' });
    assert.equal(healthRes.status, 200);
    const healthBody = healthRes.json();
    assert.equal(healthBody.status, 'ok');
    assert.equal(healthBody.service, 'digipin-api');

    const readyRes = await injectRequest(app, { path: '/ready' });
    assert.equal(readyRes.status, 200);
    assert.equal(readyRes.json().status, 'ready');
  });

  it('encodes and decodes via GET and POST', async () => {
    const app = createTestApp();
    activeApps.push(app);

    const getEncode = await injectRequest(app, {
      path: '/api/digipin/encode?latitude=13.11179621&longitude=80.20264269',
    });
    assert.equal(getEncode.status, 200);
    assert.deepEqual(getEncode.json(), { digipin: '4T396F42L7' });

    const postEncode = await injectRequest(app, {
      method: 'POST',
      path: '/api/digipin/encode',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude: 13.11179621, longitude: 80.20264269 }),
    });
    assert.equal(postEncode.status, 200);
    assert.deepEqual(postEncode.json(), { digipin: '4T396F42L7' });

    const getDecode = await injectRequest(app, {
      path: '/api/digipin/decode?digipin=4t396f42l7',
    });
    assert.equal(getDecode.status, 200);
    const decoded = getDecode.json();
    assert.match(decoded.latitude, /^13\.111\d+$/);
    assert.match(decoded.longitude, /^80\.202\d+$/);

    const postDecode = await injectRequest(app, {
      method: 'POST',
      path: '/api/digipin/decode',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ digipin: '4T396F42L7' }),
    });
    assert.equal(postDecode.status, 200);
    assert.deepEqual(postDecode.json(), decoded);
  });

  it('rejects NaN, malformed query numbers, HPP arrays, missing bodies, bad JSON, and wrong Content-Type', async () => {
    const app = createTestApp({ JSON_BODY_LIMIT: '1kb' });
    activeApps.push(app);

    // Malformed query param (would previously pass parseFloat)
    const garbageNum = await injectRequest(app, {
      path: '/api/digipin/encode?latitude=13.11abc&longitude=80.20',
    });
    assert.equal(garbageNum.status, 400);
    assert.equal(garbageNum.json().code, 'INVALID_NUMBER_FORMAT');

    // NaN in query
    const nanQuery = await injectRequest(app, {
      path: '/api/digipin/encode?latitude=NaN&longitude=80.20',
    });
    assert.equal(nanQuery.status, 400);

    // Duplicate query parameters (HTTP Parameter Pollution)
    const hppQuery = await injectRequest(app, {
      path: '/api/digipin/encode?latitude=13.1&latitude=14.1&longitude=80.2',
    });
    assert.equal(hppQuery.status, 400);
    assert.equal(hppQuery.json().code, 'INVALID_PARAMETER_TYPE');

    // POST with missing body / no Content-Type (previously threw 500 HTML stack trace)
    const emptyPost = await injectRequest(app, {
      method: 'POST',
      path: '/api/digipin/encode',
    });
    assert.equal(emptyPost.status, 400);
    assert.equal(emptyPost.json().code, 'INVALID_PAYLOAD');

    // POST with wrong Content-Type
    const wrongType = await injectRequest(app, {
      method: 'POST',
      path: '/api/digipin/encode',
      headers: { 'Content-Type': 'text/plain' },
      body: 'latitude=13.1&longitude=80.2',
    });
    assert.equal(wrongType.status, 415);
    assert.equal(wrongType.json().code, 'UNSUPPORTED_MEDIA_TYPE');

    // Malformed JSON
    const badJson = await injectRequest(app, {
      method: 'POST',
      path: '/api/digipin/encode',
      headers: { 'Content-Type': 'application/json' },
      body: '{"latitude": 13.1,',
    });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.json().code, 'INVALID_JSON');

    // Oversized JSON payload
    const hugeBody = JSON.stringify({ latitude: 13.1, longitude: 80.2, pad: 'x'.repeat(2048) });
    const tooLarge = await injectRequest(app, {
      method: 'POST',
      path: '/api/digipin/encode',
      headers: { 'Content-Type': 'application/json' },
      body: hugeBody,
    });
    assert.equal(tooLarge.status, 413);
    assert.equal(tooLarge.json().code, 'PAYLOAD_TOO_LARGE');

    // Type coercion attack in JSON body
    const coerced = await injectRequest(app, {
      method: 'POST',
      path: '/api/digipin/encode',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude: '13.1', longitude: true }),
    });
    assert.equal(coerced.status, 400);
  });

  it('sets security headers, sanitizes X-Request-Id, and returns JSON 404', async () => {
    const app = createTestApp({ NODE_ENV: 'production', ENABLE_HSTS: 'true' });
    activeApps.push(app);

    const res = await injectRequest(app, {
      path: '/api/digipin/decode?digipin=4T396F42L7',
      headers: { 'X-Request-Id': 'valid_req-123' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'DENY');
    assert.equal(res.headers['referrer-policy'], 'no-referrer');
    assert.equal(res.headers['cross-origin-opener-policy'], 'same-origin');
    assert.equal(res.headers['cross-origin-resource-policy'], 'same-origin');
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.match(res.headers['strict-transport-security'], /max-age=31536000/);
    assert.equal(res.headers['x-request-id'], 'valid_req-123');

    // Unsafe request ID is replaced with UUID
    const badIdRes = await injectRequest(app, {
      path: '/non-existent',
      headers: { 'X-Request-Id': 'bad id with spaces!' },
    });
    assert.equal(badIdRes.status, 404);
    const reqId = badIdRes.headers['x-request-id'];
    assert.notEqual(reqId, 'bad id with spaces!');
    assert.match(reqId, /^[0-9a-f-]{36}$/);
    assert.equal(badIdRes.json().code, 'ROUTE_NOT_FOUND');
  });

  it('enforces CORS allowlist when configured', async () => {
    const app = createTestApp({
      CORS_ORIGINS: 'https://trusted.example.gov.in',
    });
    activeApps.push(app);

    const allowed = await injectRequest(app, {
      path: '/health',
      headers: { Origin: 'https://trusted.example.gov.in' },
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers['access-control-allow-origin'], 'https://trusted.example.gov.in');

    const denied = await injectRequest(app, {
      path: '/health',
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.json().code, 'CORS_FORBIDDEN');
  });

  it('enforces rate limits and skips health probes', async () => {
    const app = createTestApp({
      RATE_LIMIT_WINDOW_MS: '60000',
      RATE_LIMIT_MAX_REQUESTS: '2',
    });
    activeApps.push(app);

    const r1 = await injectRequest(app, { path: '/api/digipin/decode?digipin=4T396F42L7' });
    assert.equal(r1.status, 200);
    assert.equal(r1.headers['ratelimit-limit'], '2');
    assert.equal(r1.headers['ratelimit-remaining'], '1');

    const r2 = await injectRequest(app, { path: '/api/digipin/decode?digipin=4T396F42L7' });
    assert.equal(r2.status, 200);
    assert.equal(r2.headers['ratelimit-remaining'], '0');

    const r3 = await injectRequest(app, { path: '/api/digipin/decode?digipin=4T396F42L7' });
    assert.equal(r3.status, 429);
    assert.ok(r3.headers['retry-after']);
    assert.equal(r3.json().code, 'RATE_LIMIT_EXCEEDED');

    // Health checks remain accessible even while rate-limited
    const health = await injectRequest(app, { path: '/health' });
    assert.equal(health.status, 200);
  });

  it('serves documentation routes, blocks dotfiles, and supports disabling /api-docs', async () => {
    const app = createTestApp({ ENABLE_API_DOCS: 'true' });
    activeApps.push(app);

    const docs = await injectRequest(app, { path: '/api-docs/' });
    assert.equal(docs.status, 200);

    const privacy = await injectRequest(app, { path: '/privacy-policy' });
    assert.equal(privacy.status, 200);

    const disclaimer = await injectRequest(app, { path: '/disclaimer' });
    assert.equal(disclaimer.status, 200);

    const dotfile = await injectRequest(app, { path: '/docs/.env' });
    assert.equal(dotfile.status, 404);

    const appNoDocs = createTestApp({ ENABLE_API_DOCS: 'false' });
    activeApps.push(appNoDocs);

    const disabledDocs = await injectRequest(appNoDocs, { path: '/api-docs/' });
    assert.equal(disabledDocs.status, 404);
  });
});
