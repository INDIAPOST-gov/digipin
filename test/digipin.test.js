const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  getDigiPin,
  getLatLngFromDigiPin,
  isValidDigiPin,
  BOUNDS,
} = require('../src/digipin');

describe('DIGIPIN Core Domain', () => {
  it('encodes known coordinates to the expected DIGIPIN', () => {
    const pin = getDigiPin(13.11179621, 80.20264269);
    assert.equal(pin, '4T396F42L7');
  });

  it('decodes known DIGIPIN to central coordinates within grid cell precision', () => {
    const coords = getLatLngFromDigiPin('4P3JK852C9');
    assert.equal(typeof coords.latitude, 'string');
    assert.equal(typeof coords.longitude, 'string');
    assert.match(coords.latitude, /^\d+\.\d{6}$/);
    assert.match(coords.longitude, /^\d+\.\d{6}$/);

    // Re-encoding decoded center point must return the exact same DIGIPIN
    const reEncoded = getDigiPin(Number(coords.latitude), Number(coords.longitude));
    assert.equal(reEncoded, '4P3JK852C9');
  });

  it('decodes lowercase DIGIPIN inputs case-insensitively', () => {
    const upper = getLatLngFromDigiPin('4T396F42L7');
    const lower = getLatLngFromDigiPin('4t396f42l7');
    assert.deepEqual(lower, upper);
  });

  it('handles exact boundary coordinates without throwing', () => {
    assert.equal(getDigiPin(BOUNDS.minLat, BOUNDS.minLon).length, 10);
    assert.equal(getDigiPin(BOUNDS.maxLat, BOUNDS.maxLon).length, 10);
    assert.equal(getDigiPin(BOUNDS.minLat, BOUNDS.maxLon).length, 10);
    assert.equal(getDigiPin(BOUNDS.maxLat, BOUNDS.minLon).length, 10);
  });

  it('rejects NaN, Infinity, non-numeric, and out-of-range coordinates', () => {
    const invalidInputs = [
      [NaN, 80.2],
      [13.1, NaN],
      [Infinity, 80.2],
      [13.1, -Infinity],
      [undefined, 80.2],
      [null, 80.2],
      ['13.1', 80.2],
      [true, 80.2],
      [{}, 80.2],
      [BOUNDS.minLat - 0.001, 80.2],
      [BOUNDS.maxLat + 0.001, 80.2],
      [13.1, BOUNDS.minLon - 0.001],
      [13.1, BOUNDS.maxLon + 0.001],
    ];

    for (const [lat, lon] of invalidInputs) {
      assert.throws(() => getDigiPin(lat, lon), /Latitude|Longitude/);
    }
  });

  it('rejects invalid DIGIPIN formats (hyphens, internal spaces, wrong length, invalid chars, non-strings)', () => {
    const invalidPins = [
      null,
      undefined,
      1234567890,
      {},
      ['4T396F42L7'],
      '',
      '4T396F42L',
      '4T396F42L77',
      '4T3-96F-42L7',
      '4T3 96F 42L7',
      '4T396F42L0',
      '4T396F42LA',
      '4T396F42L1',
    ];

    for (const pin of invalidPins) {
      assert.throws(() => getLatLngFromDigiPin(pin), /Invalid DIGIPIN/);
      assert.equal(isValidDigiPin(pin), false);
    }

    assert.equal(isValidDigiPin('4T396F42L7'), true);
    assert.equal(isValidDigiPin('4t396f42l7'), true);
  });
});
