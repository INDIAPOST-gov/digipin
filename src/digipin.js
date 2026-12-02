/**
 * DIGIPIN Encoder and Decoder Library
 * Developed by India Post, Department of Posts
 * Released under an open-source license for public use
 *
 * This module contains two main functions:
 *  - getDigiPin(lat, lon): Encodes latitude & longitude into a 10-digit alphanumeric DIGIPIN
 *  - getLatLngFromDigiPin(digiPin): Decodes a DIGIPIN back into its central latitude & longitude
 */

const { ValidationError } = require('./errors/AppError');

const DIGIPIN_GRID = Object.freeze([
  Object.freeze(["F", "C", "9", "8"]),
  Object.freeze(["J", "3", "2", "7"]),
  Object.freeze(["K", "4", "5", "6"]),
  Object.freeze(["L", "M", "P", "T"]),
]);

const BOUNDS = Object.freeze({
  minLat: 2.5,
  maxLat: 38.5,
  minLon: 63.5,
  maxLon: 99.5,
});

const DIGIPIN_LENGTH = 10;
const DIGIPIN_PATTERN = /^[23456789CJKLMPFT]{10}$/;

const CHAR_TO_GRID = new Map();
for (let r = 0; r < DIGIPIN_GRID.length; r++) {
  for (let c = 0; c < DIGIPIN_GRID[r].length; c++) {
    CHAR_TO_GRID.set(DIGIPIN_GRID[r][c], { row: r, col: c });
  }
}

/**
 * Validates and normalizes a DIGIPIN candidate string.
 * @param {unknown} digiPin
 * @returns {string} Uppercase 10-character DIGIPIN
 */
function normalizeAndValidateDigiPin(digiPin) {
  if (typeof digiPin !== "string") {
    throw new ValidationError(
      "Invalid DIGIPIN. DIGIPIN must be provided as a string.",
      "INVALID_DIGIPIN_TYPE"
    );
  }

  const pin = digiPin.trim().toUpperCase();

  if (pin.length !== DIGIPIN_LENGTH) {
    throw new ValidationError(
      "Invalid DIGIPIN. DIGIPIN must be a continuous 10-character string.",
      "INVALID_DIGIPIN_LENGTH"
    );
  }

  if (!DIGIPIN_PATTERN.test(pin)) {
    throw new ValidationError(
      "Invalid DIGIPIN. Only approved DIGIPIN characters (2,3,4,5,6,7,8,9,C,J,K,L,M,P,F,T) are permitted. Spaces, hyphens, and special characters are not allowed.",
      "INVALID_DIGIPIN_CHARACTERS"
    );
  }

  return pin;
}

/**
 * Checks whether a value is a valid 10-character DIGIPIN.
 * @param {unknown} digiPin
 * @returns {boolean}
 */
function isValidDigiPin(digiPin) {
  if (typeof digiPin !== "string") return false;
  return DIGIPIN_PATTERN.test(digiPin.trim().toUpperCase());
}

/**
 * Encodes latitude and longitude into a continuous 10-character alphanumeric DIGIPIN.
 * @param {number} lat - Latitude in decimal degrees [2.5, 38.5]
 * @param {number} lon - Longitude in decimal degrees [63.5, 99.5]
 * @returns {string} 10-character DIGIPIN (e.g., "4T396F42L7")
 */
function getDigiPin(lat, lon) {
  if (typeof lat !== "number" || !Number.isFinite(lat)) {
    throw new ValidationError(
      "Invalid latitude. Latitude must be a finite number.",
      "INVALID_LATITUDE"
    );
  }
  if (typeof lon !== "number" || !Number.isFinite(lon)) {
    throw new ValidationError(
      "Invalid longitude. Longitude must be a finite number.",
      "INVALID_LONGITUDE"
    );
  }

  if (lat < BOUNDS.minLat || lat > BOUNDS.maxLat) {
    throw new ValidationError("Latitude out of range", "LATITUDE_OUT_OF_RANGE");
  }
  if (lon < BOUNDS.minLon || lon > BOUNDS.maxLon) {
    throw new ValidationError("Longitude out of range", "LONGITUDE_OUT_OF_RANGE");
  }

  let minLat = BOUNDS.minLat;
  let maxLat = BOUNDS.maxLat;
  let minLon = BOUNDS.minLon;
  let maxLon = BOUNDS.maxLon;

  let digiPin = "";

  for (let level = 1; level <= DIGIPIN_LENGTH; level++) {
    const latDiv = (maxLat - minLat) / 4;
    const lonDiv = (maxLon - minLon) / 4;

    let row = 3 - Math.floor((lat - minLat) / latDiv);
    let col = Math.floor((lon - minLon) / lonDiv);

    row = Math.max(0, Math.min(row, 3));
    col = Math.max(0, Math.min(col, 3));

    digiPin += DIGIPIN_GRID[row][col];

    maxLat = minLat + latDiv * (4 - row);
    minLat = minLat + latDiv * (3 - row);

    minLon = minLon + lonDiv * col;
    maxLon = minLon + lonDiv;
  }

  return digiPin;
}

/**
 * Decodes a 10-character DIGIPIN into its corresponding central latitude and longitude.
 * @param {string} digiPin
 * @returns {{ latitude: string, longitude: string }}
 */
function getLatLngFromDigiPin(digiPin) {
  const pin = normalizeAndValidateDigiPin(digiPin);

  let minLat = BOUNDS.minLat;
  let maxLat = BOUNDS.maxLat;
  let minLon = BOUNDS.minLon;
  let maxLon = BOUNDS.maxLon;

  for (let i = 0; i < DIGIPIN_LENGTH; i++) {
    const coords = CHAR_TO_GRID.get(pin[i]);
    if (!coords) {
      throw new ValidationError("Invalid character in DIGIPIN", "INVALID_DIGIPIN_CHARACTERS");
    }

    const { row: ri, col: ci } = coords;
    const latDiv = (maxLat - minLat) / 4;
    const lonDiv = (maxLon - minLon) / 4;

    const lat1 = maxLat - latDiv * (ri + 1);
    const lat2 = maxLat - latDiv * ri;
    const lon1 = minLon + lonDiv * ci;
    const lon2 = minLon + lonDiv * (ci + 1);

    minLat = lat1;
    maxLat = lat2;
    minLon = lon1;
    maxLon = lon2;
  }

  const centerLat = (minLat + maxLat) / 2;
  const centerLon = (minLon + maxLon) / 2;

  return {
    latitude: centerLat.toFixed(6),
    longitude: centerLon.toFixed(6),
  };
}

module.exports = {
  getDigiPin,
  getLatLngFromDigiPin,
  isValidDigiPin,
  BOUNDS,
  DIGIPIN_GRID,
  DIGIPIN_PATTERN,
};
