const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const model = require('../models/auth.model');
const { termsVersion, emailConfigured, sendChallenge, consumeChallenge, validChallenge } = require('../services/auth-email');
const { notifyWorkflow } = require('../services/automation');
const { issuer, dummyHash } = require('../config/auth');
const { verifyGoogleCredential } = require('../services/googleIdentityService');
const { resolveRequestLang } = require('../services/translationService');
const { tracked } = require('../services/integrationLogs');
const googleWebClientId = /^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/;
function validGoogleWebClientId(value) { return typeof value === 'string' && googleWebClientId.test(value.trim()); }

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body?.password;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72) return null;
  return { email, password };
}

function createAuthController(database, secret, requireEmail) {
  const administratorEmails = new Set([process.env.RUTEA_ADMIN_EMAILS, process.env.RUTEA_ADMIN_EMAIL].filter(Boolean).join(',').split(',')
    .map((email) => email.trim().toLowerCase()).filter(Boolean));
  const isAdministratorEmail = (email) => administratorEmails.has(String(email || '').trim().toLowerCase());
  async function applyAdministratorAccess(user) {
    if (!user || !isAdministratorEmail(user.email)) return user;
    return model.promoteAllowlistedAdmin(database, user.email);
  }

  return {
    register: async (request, response) => {
      const input = credentials(request.body);
      const name = typeof request.body?.displayName === 'string' ? request.body.displayName.trim() : '';
      if (!input || name.length < 1 || name.length > 80) return response.status(400).json({ error: 'Indica nombre, correo y una contraseña de 12 caracteres como mínimo' });
      if (request.body.acceptTerms !== true) return response.status(400).json({ error: 'Acepta los términos y la política de privacidad.' });
      if (requireEmail && !emailConfigured()) return response.status(503).json({ error: 'La verificación por correo no está disponible.' });
      const passwordHash = await bcrypt.hash(input.password, 12);
      const user = await model.createUser(database, { name, email: input.email, passwordHash, termsVersion });
      if (!user) return response.status(409).json({ error: 'Ya existe una cuenta con ese correo. Puedes iniciar sesión o recuperar tu contraseña.' });
      const delivered = emailConfigured() ? await sendChallenge(database, user, 'verify', resolveRequestLang(request)).catch(() => false) : false;
      void notifyWorkflow(process.env.N8N_WEBHOOK_URL, { type: 'onboarding', role: 'traveler', termsVersion }, database);
      return response.status(201).json({ status: 'created', verificationRequired: requireEmail,
        ...(requireEmail && !delivered && { message: 'La cuenta se creó. El correo no pudo enviarse. Puedes pedir otro enlace.' }) });
    },
    requestChallenge: async (request, response) => {
      if (!emailConfigured()) return response.status(503).json({ error: 'El correo de cuentas no está configurado.' });
      const { email, purpose: requestedPurpose } = request.body ?? {};
      const purpose = request.path === '/forgot' ? 'reset' : request.path === '/verify/resend' ? 'verify' : requestedPurpose;
      if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        || !['verify', 'reset'].includes(purpose)) return response.status(400).json({ error: 'Solicitud inválida.' });
      const user = await model.findByEmail(database, email.trim().toLowerCase());
      if (user && (purpose === 'reset' || !user.email_verified_at)) {
        void sendChallenge(database, user, purpose, resolveRequestLang(request)).catch(() => console.error('Error al generar enlace de cuenta'));
      }
      return response.json({ status: 'recibida' });
    },
    confirmChallenge: async (request, response) => {
      const { token, purpose: requestedPurpose, password } = request.body ?? {};
      const purpose = request.path === '/verify' ? 'verify' : request.path === '/reset' ? 'reset' : requestedPurpose;
      if (!validChallenge(token) || !['verify', 'reset'].includes(purpose)
        || (purpose === 'reset' && (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72))) {
        return response.status(400).json({ error: 'Revisa el enlace y la contraseña.' });
      }
      const hash = purpose === 'reset' ? await bcrypt.hash(password, 12) : null;
      if (!await consumeChallenge(database, token, purpose, hash)) return response.status(400).json({ error: 'El enlace venció o ya se usó.' });
      return response.json({ status: 'confirmada' });
    },
    login: async (request, response) => {
      const input = credentials(request.body);
      if (!input) return response.status(401).json({ error: 'Credenciales inválidas' });
      let user = await model.findCredentials(database, input.email);
      const valid = await bcrypt.compare(input.password, user?.password_hash ?? dummyHash);
      if (!user || !valid) return response.status(401).json({ error: 'Credenciales inválidas' });
      if (requireEmail && !user.email_verified_at && !isAdministratorEmail(input.email)) return response.status(403).json({ error: 'Confirma tu correo antes de iniciar sesión.' });
      user = await applyAdministratorAccess({ ...user, email: input.email });
      const accessToken = jwt.sign({ role: user.role, version: user.credential_version }, secret,
        { issuer, subject: user.id, algorithm: 'HS256', expiresIn: '30m' });
      return response.json({ accessToken });
    },
    logout: async (request, response) => {
      await model.revokeSessions(database, request.user.id);
      return response.json({ status: 'logged_out', allSessionsRevoked: true });
    },
    googleConfig: async (_request, response) => response.json({
      enabled: process.env.GOOGLE_OAUTH_ENABLED === 'true' && validGoogleWebClientId(process.env.GOOGLE_CLIENT_ID),
      clientId: process.env.GOOGLE_OAUTH_ENABLED === 'true' && validGoogleWebClientId(process.env.GOOGLE_CLIENT_ID) ? process.env.GOOGLE_CLIENT_ID.trim() : null,
      configurationIssue: process.env.GOOGLE_OAUTH_ENABLED !== 'true' ? 'disabled'
        : !process.env.GOOGLE_CLIENT_ID?.trim() ? 'missing_client_id'
          : !validGoogleWebClientId(process.env.GOOGLE_CLIENT_ID) ? 'invalid_web_client_id' : null,
    }),
    googleLogin: async (request, response) => {
      if (process.env.GOOGLE_OAUTH_ENABLED !== 'true' || !process.env.GOOGLE_CLIENT_ID?.trim()) return response.status(503).json({ error: 'El inicio con Google no está configurado.' });
      if (!validGoogleWebClientId(process.env.GOOGLE_CLIENT_ID)) return response.status(503).json({ error: 'La credencial configurada no es un OAuth Client ID web de Google. Revisa GOOGLE_CLIENT_ID en backend/env.' });
      const { credential, acceptTerms } = request.body || {};
      if (typeof credential !== 'string' || credential.length < 100 || credential.length > 10000) return response.status(400).json({ error: 'Credencial de Google inválida.' });
      let profile;
      try {
        profile = await tracked(database, 'Google Identity', '/oauth2/v3/certs', () => verifyGoogleCredential(credential, process.env.GOOGLE_CLIENT_ID.trim()));
      } catch (error) {
        const networkCode = error.code || error.cause?.code;
        const failureCode = networkCode || error.response?.status || error.name || 'verification_failed';
        console.warn('Google Identity no verificó el ID token:', failureCode);
        if (['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'EACCES', 'ECONNRESET'].includes(networkCode)) {
          return response.status(503).json({ error: 'El backend no pudo conectarse con los certificados de Google. Revisa la conexión de red del servidor e intenta de nuevo.' });
        }
        if (/audience|recipient/i.test(error.message || '')) return response.status(401).json({ error: 'Google aceptó la cuenta, pero el Client ID configurado no coincide con el del botón. Revisa GOOGLE_CLIENT_ID.' });
        return response.status(401).json({ error: 'Google rechazó la credencial o expiró antes de que RUTEA pudiera verificarla. Intenta de nuevo.' });
      }
      let user = await model.findGoogleUser(database, profile.sub, profile.email);
      if (user?.google_sub && user.google_sub !== profile.sub) return response.status(409).json({ error: 'Ese correo ya está vinculado con otra cuenta de Google.' });
      if (user && !user.google_sub) user = await model.linkGoogleUser(database, { id: user.id, sub: profile.sub });
      if (!user) {
        if (acceptTerms !== true) return response.status(428).json({ error: 'Acepta los términos y la política de privacidad para crear tu cuenta.', requiresTerms: true });
        user = await model.createGoogleUser(database, { ...profile, termsVersion });
        if (!user) {
          const existing = await model.findGoogleUser(database, profile.sub, profile.email);
          if (existing?.google_sub === profile.sub) user = existing;
          else return response.status(409).json({ error: 'Ya existe una cuenta con ese correo y no se pudo vincular.' });
        }
      } else if (!user.terms_accepted_at) {
        if (acceptTerms !== true) return response.status(428).json({ error: 'Acepta los términos para continuar.', requiresTerms: true });
        await database.query('update rutea.users set terms_version = $2, terms_accepted_at = now() where id = $1', [user.id, termsVersion]);
      }
      user.email = profile.email;
      user = await applyAdministratorAccess(user);
      const accessToken = jwt.sign({ role: user.role, version: user.credential_version }, secret,
        { issuer, subject: user.id, algorithm: 'HS256', expiresIn: '30m' });
      return response.json({ accessToken, isNewAccount: !user.google_sub });
    },
  };
}

module.exports = { createAuthController, credentials, validGoogleWebClientId };
