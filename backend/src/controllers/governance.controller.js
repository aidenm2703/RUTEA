const bcrypt = require('bcrypt');
const model = require('../models/governance.model');
const { notifyWorkflow, removalWebhook } = require('../services/automation');
const { sendAccountMail } = require('../services/mailService');
const { httpError } = require('../utils/httpError');

function page(rows) {
  const items = rows.slice(0, 50);
  return { items, next: rows.length > 50 ? items.at(-1).id : null };
}

function createGovernanceController(database) {
  return {
    listAgentRuns: async (request, response) => {
      const result = page(await model.listAgentRuns(database, request.query.before));
      return response.json({ runs: result.items, next: result.next });
    },
    listIntegrationLogs: async (request, response) => {
      const result = page(await model.listIntegrationLogs(database, request.query.before));
      return response.json({ logs: result.items, next: result.next });
    },
    removeAccount: async (request, response) => {
      const { password, confirmation } = request.body ?? {};
      if (confirmation !== 'ELIMINAR' || typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72) {
        throw httpError(400, 'Escribe tu contraseña y confirma la eliminación.');
      }
      const hash = await model.getPasswordHash(database, request.user.id);
      if (!hash || !await bcrypt.compare(password, hash)) throw httpError(403, 'No se pudo verificar tu contraseña.');
      const email = await model.removeAccount(database, request.user.id, hash);
      if (!email) throw httpError(409, 'La cuenta cambi\u00f3. Vuelve a iniciar sesi\u00f3n.');
      void notifyWorkflow(removalWebhook(), { type: 'removed' }, database);
      const notificationSent = await sendAccountMail(database, email, 'deletion', '');
      return response.json({ status: 'eliminada', notificationSent });
    },
  };
}

module.exports = { createGovernanceController };
