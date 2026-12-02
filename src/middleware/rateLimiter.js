const { RateLimitError } = require('../errors/AppError');

function createRateLimiter({
  windowMs = 60_000,
  maxRequests = 120,
  maxEntries = 10_000,
  skipPaths = ['/health', '/ready'],
} = {}) {
  const store = new Map();
  const skipSet = new Set(skipPaths);

  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(key);
      }
    }
  }, Math.max(windowMs, 10_000));

  if (typeof cleanupInterval.unref === 'function') {
    cleanupInterval.unref();
  }

  function evictIfNeeded(now) {
    if (store.size < maxEntries) return;

    // Entries are inserted with monotonically non-decreasing resetAt, so
    // any expired entries sit at the front of the Map.
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(key);
      } else {
        break;
      }
    }

    if (store.size >= maxEntries) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) {
        store.delete(oldestKey);
      }
    }
  }

  function middleware(req, res, next) {
    if (skipSet.has(req.path)) {
      return next();
    }

    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    let entry = store.get(key);

    if (!entry || entry.resetAt <= now) {
      evictIfNeeded(now);
      entry = { count: 0, resetAt: now + windowMs };
      store.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, maxRequests - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(maxRequests));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.count > maxRequests) {
      res.setHeader('Retry-After', String(resetSeconds));
      return next(
        new RateLimitError(
          `Rate limit exceeded. Try again in ${resetSeconds} second(s).`,
          resetSeconds
        )
      );
    }

    return next();
  }

  middleware.destroy = () => {
    clearInterval(cleanupInterval);
    store.clear();
  };

  return middleware;
}

module.exports = {
  createRateLimiter,
};
