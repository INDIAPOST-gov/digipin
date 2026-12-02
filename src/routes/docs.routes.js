const express = require('express');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');
const fs = require('fs');
const path = require('path');

function createDocsRouter(config) {
  const router = express.Router();

  if (config.enableApiDocs) {
    const swaggerRaw = fs.readFileSync(config.swaggerPath, 'utf8');
    const swaggerDocument = YAML.parse(swaggerRaw);
    // Provide relative base server first so Swagger UI "Try it out" matches host/port/protocol
    swaggerDocument.servers = [
      { url: '/api', description: 'Current server' },
      ...(Array.isArray(swaggerDocument.servers) ? swaggerDocument.servers : []),
    ];

    router.use(
      '/api-docs',
      swaggerUi.serve,
      swaggerUi.setup(swaggerDocument, {
        customSiteTitle: 'DIGIPIN API Documentation',
      })
    );
  }

  router.get('/privacy-policy', (req, res, next) => {
    res.sendFile(path.join(config.docsDir, 'privacy-policy.html'), (err) => {
      if (err) next(err);
    });
  });

  router.get('/disclaimer', (req, res, next) => {
    res.sendFile(path.join(config.docsDir, 'disclaimer.html'), (err) => {
      if (err) next(err);
    });
  });

  router.use(
    '/docs',
    express.static(config.docsDir, {
      dotfiles: 'deny',
      index: false,
      fallthrough: true,
      maxAge: config.isProduction ? '1h' : 0,
    })
  );

  return router;
}

module.exports = {
  createDocsRouter,
};
