const { timingSafeEqual } = require('node:crypto');

function internalApiKey(request, response, next) {
  const secret = process.env.INTERNAL_API_KEY;
  const actual = Buffer.from(request.get('authorization') ?? '');
  const expected = Buffer.from('Bearer ' + secret);
  if (!secret || secret.length < 32 || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return response.status(401).json({ error: 'Acceso no autorizado.' });
  }
  return next();
}

module.exports = { internalApiKey };
