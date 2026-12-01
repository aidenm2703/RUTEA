const { Router } = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const { termsVersion, emailConfigured, sendChallenge, consumeChallenge, validChallenge } = require('../services/auth-email');
const { notifyWorkflow } = require('../services/automation');

const issuer = 'rutea';
const dummyHash = '$2b$12$9yNCQhWIq9zKtfk6Ph.CDecrlQK9P8wkC0GNXFzWn2b48zoVua1pW';
const profileColumns = 'id, display_name, role, home_province_slug, home_canton_code';

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body?.password;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72) {
    return null;
  }
  return { email, password };
}

function createAuthRouter(database, secret, allowRegistration) {
  const router = Router();
  const requireEmail = process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
  router.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: { error: 'Demasiados intentos. Vuelve a intentarlo más tarde.' },
  }));
  if (allowRegistration) {
    router.post('/register', async (request, response) => {
      const input = credentials(request.body);
      const name = typeof request.body?.displayName === 'string' ? request.body.displayName.trim() : '';
      if (!input || name.length < 1 || name.length > 80) {
        return response.status(400).json({ error: 'Indica nombre, correo y una contraseña de 12 caracteres como mínimo' });
      }
      if (request.body.acceptTerms !== true) return response.status(400).json({ error: 'Acepta los términos y la política de privacidad.' });
      if (requireEmail && !emailConfigured()) return response.status(503).json({ error: 'La verificación por correo no está disponible.' });
      const hash = await bcrypt.hash(input.password, 12);
      const { rows: [user] } = await database.query(`
        insert into rutea.users (display_name, email, password_hash, terms_version, terms_accepted_at)
        values ($1, $2, $3, $4, now()) on conflict (email) do nothing returning id, email
      `, [name, input.email, hash, termsVersion]);
      if (!user) return response.status(409).json({ error: 'Ya existe una cuenta con ese correo. Puedes iniciar sesión o recuperar tu contraseña.' });
      const delivered = emailConfigured() ? await sendChallenge(database, user, 'verify').catch(() => false) : false;
      void notifyWorkflow(process.env.N8N_WEBHOOK_URL, { type: 'onboarding', role: 'traveler', termsVersion }, database);
      return response.status(201).json({ status: 'created', verificationRequired: requireEmail,
        ...(requireEmail && !delivered && { message: 'La cuenta se creó. El correo no pudo enviarse. Puedes pedir otro enlace.' }) });

    });
  }
  router.post(['/email/request', '/forgot', '/verify/resend'], async (request, response) => {
    if (!emailConfigured()) return response.status(503).json({ error: 'El correo de cuentas no está configurado.' });
    const { email, purpose: requestedPurpose } = request.body ?? {};
    const purpose = request.path === '/forgot' ? 'reset' : request.path === '/verify/resend' ? 'verify' : requestedPurpose;
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || !['verify', 'reset'].includes(purpose)) return response.status(400).json({ error: 'Solicitud inválida.' });
    const { rows: [user] } = await database.query('select id, email, email_verified_at from rutea.users where email = $1',
      [email.trim().toLowerCase()]);
    if (user && (purpose === 'reset' || !user.email_verified_at)) {
      void sendChallenge(database, user, purpose).catch(() => console.error('Error al generar enlace de cuenta'));
    }
    return response.json({ status: 'recibida' });
  });
  router.post(['/email/confirm', '/verify', '/reset'], async (request, response) => {
    const { token, purpose: requestedPurpose, password } = request.body ?? {};
    const purpose = request.path === '/verify' ? 'verify' : request.path === '/reset' ? 'reset' : requestedPurpose;
    if (!validChallenge(token) || !['verify', 'reset'].includes(purpose)
      || (purpose === 'reset' && (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72))) {
      return response.status(400).json({ error: 'Revisa el enlace y la contraseña.' });
    }
    const hash = purpose === 'reset' ? await bcrypt.hash(password, 12) : null;
    if (!await consumeChallenge(database, token, purpose, hash)) return response.status(400).json({ error: 'El enlace venció o ya se usó.' });
    return response.json({ status: 'confirmada' });
  });
  router.post('/login', async (request, response) => {
    const input = credentials(request.body);
    if (!input) return response.status(401).json({ error: 'Credenciales inválidas' });
    const { rows: [user] } = await database.query(
      `select ${profileColumns}, password_hash, email_verified_at, credential_version from rutea.users where email = $1`, [input.email],
    );
    const valid = await bcrypt.compare(input.password, user?.password_hash ?? dummyHash);
    if (!user || !valid) return response.status(401).json({ error: 'Credenciales inválidas' });
    if (requireEmail && !user.email_verified_at) return response.status(403).json({ error: 'Confirma tu correo antes de iniciar sesión.' });
    const accessToken = jwt.sign({ role: user.role, version: user.credential_version }, secret, {
      issuer, subject: user.id, algorithm: 'HS256', expiresIn: '30m',
    });
    return response.json({ accessToken });
  });
  return router;
}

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
    const { rows: [user] } = await database.query(
      `select ${profileColumns} from rutea.users where id = $1 and credential_version = $2`,
      [claims.sub, Number.isInteger(claims.version) ? claims.version : 0],
    );
    if (!user) return response.status(401).json({ error: 'Sesión inválida o vencida' });
    request.user = user;
    return next();
  };
}

module.exports = { createAuthRouter, createAuthentication };
