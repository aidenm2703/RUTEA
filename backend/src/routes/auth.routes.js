const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { createAuthController } = require('../controllers/auth.controller');
const { createAuthentication } = require('../middlewares/authenticate');
const { asyncHandler } = require('../middlewares/asyncHandler');

function createAuthRouter(database, secret, allowRegistration) {
  const router = Router();
  const controller = createAuthController(database, secret, process.env.REQUIRE_EMAIL_VERIFICATION === 'true', allowRegistration);
  router.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: { error: 'Demasiados intentos. Vuelve a intentarlo más tarde.' },
  }));
  router.get('/config', (_request, response) => response.json({ registrationEnabled: Boolean(allowRegistration) }));
  if (allowRegistration) {
    router.post('/register', asyncHandler(controller.register));
  } else {
    router.post('/register', (_request, response) => response.status(403).json({
      error: 'El registro de cuentas está deshabilitado en este entorno.',
      code: 'REGISTRATION_DISABLED',
    }));
  }
  router.post(['/email/request', '/forgot', '/verify/resend'], asyncHandler(controller.requestChallenge));
  router.post(['/email/confirm', '/verify', '/reset'], asyncHandler(controller.confirmChallenge));
  router.post('/login', asyncHandler(controller.login));
  router.post('/logout', createAuthentication(database, secret), asyncHandler(async (request, response) => {
    await database.query(
      'update rutea.users set credential_version = credential_version + 1 where id = $1',
      [request.user.id],
    );
    return response.json({ status: 'closed' });
  }));
  router.get('/google/config', asyncHandler(controller.googleConfig));
  router.post('/google', asyncHandler(controller.googleLogin));
  return router;
}

module.exports = { createAuthRouter, createAuthentication };
