const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { createGovernanceController } = require('../controllers/governance.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { requireRole } = require('../middlewares/requireRole');
const { validate } = require('../middlewares/validate');

const auditor = requireRole('auditor', 'admin');
const validCursor = validate(({ query }) => query.before === undefined
  || (typeof query.before === 'string' && /^[1-9]\d{0,17}$/.test(query.before)) || 'Página inválida.');

function createGovernanceRouter(database) {
  const router = Router();
  const controller = createGovernanceController(database);
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/audit/agents', auditor, validCursor, asyncHandler(controller.listAgentRuns));
  router.get('/audit/integrations', auditor, validCursor, asyncHandler(controller.listIntegrationLogs));
  router.delete('/account', rateLimit({ windowMs: 15 * 60000, limit: 5,
    message: { error: 'Espera antes de intentar eliminar la cuenta de nuevo.' } }), asyncHandler(controller.removeAccount));
  return router;
}

module.exports = { createGovernanceRouter };
