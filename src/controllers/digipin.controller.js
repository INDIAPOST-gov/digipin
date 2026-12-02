const { getDigiPin, getLatLngFromDigiPin } = require('../digipin');
const { validateEncodeRequest, validateDecodeRequest } = require('../validators/digipin.validator');

function encodeFromQuery(req, res) {
  const { latitude, longitude } = validateEncodeRequest(req.query, { fromQuery: true });
  const digipin = getDigiPin(latitude, longitude);
  res.json({ digipin });
}

function encodeFromBody(req, res) {
  const { latitude, longitude } = validateEncodeRequest(req.body, { fromQuery: false });
  const digipin = getDigiPin(latitude, longitude);
  res.json({ digipin });
}

function decodeFromQuery(req, res) {
  const { digipin } = validateDecodeRequest(req.query, { fromQuery: true });
  const coords = getLatLngFromDigiPin(digipin);
  res.json(coords);
}

function decodeFromBody(req, res) {
  const { digipin } = validateDecodeRequest(req.body, { fromQuery: false });
  const coords = getLatLngFromDigiPin(digipin);
  res.json(coords);
}

module.exports = {
  encodeFromQuery,
  encodeFromBody,
  decodeFromQuery,
  decodeFromBody,
};
