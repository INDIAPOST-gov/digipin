const DOCS_PREFIXES = ['/api-docs', '/privacy-policy', '/disclaimer', '/docs'];

const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";
const DOCS_CSP =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'";

function isDocsPath(path) {
  return DOCS_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

function createSecurityHeadersMiddleware(config) {
  return function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(), payment=()');

    const docsRoute = isDocsPath(req.path);
    res.setHeader('Content-Security-Policy', docsRoute ? DOCS_CSP : API_CSP);

    if (!docsRoute && req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }

    if (config.enableHsts) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    next();
  };
}

module.exports = {
  createSecurityHeadersMiddleware,
};
