const express = require('express');
const { AppError } = require('../errors/AppError');
const {
  encodeFromQuery,
  encodeFromBody,
  decodeFromQuery,
  decodeFromBody,
} = require('../controllers/digipin.controller');

function requireJsonContentType(req, res, next) {
  const contentType = req.headers['content-type'];
  if (contentType && !req.is('application/json')) {
    return next(
      new AppError(
        'Unsupported Media Type. Content-Type must be application/json.',
        415,
        'UNSUPPORTED_MEDIA_TYPE'
      )
    );
  }
  return next();
}

const router = express.Router();

router.get('/encode', encodeFromQuery);
router.post('/encode', requireJsonContentType, encodeFromBody);

router.get('/decode', decodeFromQuery);
router.post('/decode', requireJsonContentType, decodeFromBody);

module.exports = router;
