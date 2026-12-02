require('dotenv').config();
const http = require('http');
const app = require('./src/app');

const config = app.locals.config;

const server = http.createServer(app);

// Mitigate Slowloris / hanging connections
server.requestTimeout = config.serverTimeoutMs;
server.headersTimeout = config.headersTimeoutMs;
server.keepAliveTimeout = config.keepAliveTimeoutMs;

server.on('error', (err) => {
  console.error('Failed to start DIGIPIN API server:', err.message);
  process.exit(1);
});

server.listen(config.port, config.host, () => {
  const displayHost = config.host === '0.0.0.0' ? 'localhost' : config.host;
  console.log(
    `DIGIPIN API (${config.nodeEnv}) listening on http://${displayHost}:${config.port}`
  );
  if (config.enableApiDocs) {
    console.log(`API docs available at http://${displayHost}:${config.port}/api-docs`);
  }
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Gracefully shutting down DIGIPIN API...`);

  const forceTimer = setTimeout(() => {
    console.error('Forced shutdown after timeout exceeded.');
    process.exit(1);
  }, config.shutdownTimeoutMs);

  if (typeof forceTimer.unref === 'function') {
    forceTimer.unref();
  }

  if (app.locals.rateLimiter && typeof app.locals.rateLimiter.destroy === 'function') {
    app.locals.rateLimiter.destroy();
  }

  server.close((err) => {
    clearTimeout(forceTimer);
    if (err) {
      console.error('Error during server shutdown:', err.message);
      process.exit(1);
    }
    console.log('DIGIPIN API shut down cleanly.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  shutdown('uncaughtException');
});
