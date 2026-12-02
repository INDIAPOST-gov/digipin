const { ValidationError } = require('../errors/AppError');

const STRICT_NUMBER_REGEX = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function assertPlainObject(value, message) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationError(message, 'INVALID_PAYLOAD');
  }
}

function parseStrictCoordinate(raw, fieldName, fromQuery) {
  if (raw === undefined || raw === null) {
    throw new ValidationError(`Missing required parameter: ${fieldName}.`, 'MISSING_PARAMETER');
  }

  if (Array.isArray(raw) || typeof raw === 'object') {
    throw new ValidationError(
      `Invalid ${fieldName}. Duplicate or structured values are not permitted.`,
      'INVALID_PARAMETER_TYPE'
    );
  }

  if (fromQuery) {
    if (typeof raw !== 'string') {
      throw new ValidationError(`Invalid ${fieldName}. Expected a numeric query parameter.`, 'INVALID_PARAMETER_TYPE');
    }
    const trimmed = raw.trim();
    if (!trimmed || !STRICT_NUMBER_REGEX.test(trimmed)) {
      throw new ValidationError(
        `Invalid ${fieldName}. Value must be a valid finite decimal number.`,
        'INVALID_NUMBER_FORMAT'
      );
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      throw new ValidationError(`Invalid ${fieldName}. Value must be a finite number.`, 'INVALID_NUMBER_FORMAT');
    }
    return num;
  }

  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new ValidationError(
      `Invalid ${fieldName}. Value must be a finite number.`,
      'INVALID_PARAMETER_TYPE'
    );
  }

  return raw;
}

function validateEncodeRequest(source, { fromQuery = false } = {}) {
  assertPlainObject(
    source,
    fromQuery
      ? 'Invalid query parameters.'
      : 'Invalid request body. Expected a JSON object with latitude and longitude.'
  );

  const latitude = parseStrictCoordinate(source.latitude, 'latitude', fromQuery);
  const longitude = parseStrictCoordinate(source.longitude, 'longitude', fromQuery);

  return { latitude, longitude };
}

function validateDecodeRequest(source, { fromQuery = false } = {}) {
  assertPlainObject(
    source,
    fromQuery
      ? 'Invalid query parameters.'
      : 'Invalid request body. Expected a JSON object with digipin.'
  );

  const { digipin } = source;
  if (digipin === undefined || digipin === null) {
    throw new ValidationError('Missing required parameter: digipin.', 'MISSING_PARAMETER');
  }

  if (typeof digipin !== 'string') {
    throw new ValidationError(
      'Invalid DIGIPIN. DIGIPIN must be provided as a string.',
      'INVALID_DIGIPIN_TYPE'
    );
  }

  return { digipin };
}

module.exports = {
  validateEncodeRequest,
  validateDecodeRequest,
};
