const { version } = require('../../package.json');

function getHealth(req, res) {
  res.json({
    status: 'ok',
    service: 'digipin-api',
    version,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}

function getReady(req, res) {
  res.json({
    status: 'ready',
    service: 'digipin-api',
    version,
    timestamp: new Date().toISOString(),
  });
}

module.exports = {
  getHealth,
  getReady,
};
