const jwt = require('jsonwebtoken');
const { issuer } = require('../config/auth');
const { findSessionUser } = require('../models/auth.model');

function createAuthentication(database, secret) {
  return async (request, response, next) => {
    const token = request.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    let claims;
    try {
      claims = jwt.verify(token, secret, { issuer, algorithms: ['HS256'] });
    } catch {
      return response.status(401).json({ error: 'Sesión inválida o vencida' });
    }
    if (typeof claims.sub !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(claims.sub)) {
      return response.status(401).json({ error: 'Sesión inválida o vencida' });
    }
    const user = await findSessionUser(database, claims.sub, Number.isInteger(claims.version) ? claims.version : 0);
    if (!user) return response.status(401).json({ error: 'Sesión inválida o vencida' });
    request.user = user;
    return next();
  };
}

module.exports = { createAuthentication };
