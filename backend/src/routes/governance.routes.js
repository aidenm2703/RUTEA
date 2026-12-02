const { Router } = require('express');
const bcrypt = require('bcrypt');
const { notifyWorkflow, removalWebhook } = require('../services/automation');
const { rateLimit } = require('express-rate-limit');

function createGovernanceRouter(database) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/audit/agents', async (request, response) => {
    if (!['auditor', 'admin'].includes(request.user.role)) {
      return response.status(403).json({ error: 'Se requiere acceso de auditoría.' });
    }
    const { before } = request.query;
    if (before !== undefined && (typeof before !== 'string' || !/^[1-9]\d{0,17}$/.test(before))) {
      return response.status(400).json({ error: 'Página inválida.' });
    }
    let rows;
    try {
      ({ rows } = await database.query(`
        select id::text, user_id, agent_slug, specialist_slug, purpose, model_used, prompt_tokens, output_tokens, error_code, status, duration_ms, created_at
        from rutea.ai_agent_runs where ($1::bigint is null or id < $1)
        order by id desc limit 51
      `, [before ?? null]));
    } catch (error) {
      if (error.code !== '42703') throw error;
      ({ rows } = await database.query(`
        select id::text, user_id, agent_slug, status, duration_ms, created_at
        from rutea.ai_agent_runs where ($1::bigint is null or id < $1)
        order by id desc limit 51
      `, [before ?? null]));
    }
    const runs = rows.slice(0, 50);
    return response.json({ runs, next: rows.length > 50 ? runs.at(-1).id : null });
  });

  router.get('/audit/integrations', async (request, response) => {
    if (!['auditor', 'admin'].includes(request.user.role)) {
      return response.status(403).json({ error: 'Se requiere acceso de auditoría.' });
    }
    const { before } = request.query;
    if (before !== undefined && (typeof before !== 'string' || !/^[1-9]\d{0,17}$/.test(before))) {
      return response.status(400).json({ error: 'Página inválida.' });
    }
    const { rows } = await database.query(`
      select id::text, api, endpoint, status, ms, fecha from rutea.integration_logs
      where ($1::bigint is null or id < $1) order by id desc limit 51
    `, [before ?? null]);
    const logs = rows.slice(0, 50);
    return response.json({ logs, next: rows.length > 50 ? logs.at(-1).id : null });
  });

  router.delete('/account', rateLimit({ windowMs: 15 * 60000, limit: 5,
    message: { error: 'Espera antes de intentar eliminar la cuenta de nuevo.' } }), async (request, response) => {
    const { password, confirmation } = request.body ?? {};
    if (confirmation !== 'ELIMINAR' || typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 72) {
      return response.status(400).json({ error: 'Escribe tu contraseña y confirma la eliminación.' });
    }
    const id = request.user.id;
    const { rows: [account] } = await database.query('select password_hash from rutea.users where id = $1', [id]);
    if (!account || !await bcrypt.compare(password, account.password_hash)) {
      return response.status(403).json({ error: 'No se pudo verificar tu contraseña.' });
    }
    const { rows } = await database.query(`
      with removed as (delete from rutea.users where id = $1 and password_hash = $2 returning id),
      logged as (insert into rutea.account_removals (removed_at) select now() from removed)
      select id from removed
    `, [id, account.password_hash]);
    if (!rows.length) return response.status(409).json({ error: 'La cuenta cambió. Vuelve a iniciar sesión.' });
    void notifyWorkflow(removalWebhook(), { type: 'removed' }, database);
    return response.json({ status: 'eliminada' });
  });
  return router;
}

module.exports = { createGovernanceRouter };
