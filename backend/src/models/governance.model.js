async function listAgentRuns(database, before) {
  try {
    const result = await database.query(`
      select id::text, user_id, agent_slug, specialist_slug, purpose, model_used, prompt_tokens, output_tokens, error_code, status, duration_ms, created_at
      from rutea.ai_agent_runs where ($1::bigint is null or id < $1) order by id desc limit 51
    `, [before ?? null]);
    return result.rows;
  } catch (error) {
    if (error.code !== '42703') throw error;
    const { rows } = await database.query(`
      select id::text, user_id, agent_slug, status, duration_ms, created_at
      from rutea.ai_agent_runs where ($1::bigint is null or id < $1) order by id desc limit 51
    `, [before ?? null]);
    return rows;
  }
}

async function listIntegrationLogs(database, before) {
  const { rows } = await database.query(`
    select id::text, api, endpoint, status, ms, fecha from rutea.integration_logs
    where ($1::bigint is null or id < $1) order by id desc limit 51
  `, [before ?? null]);
  return rows;
}

async function getPasswordHash(database, userId) {
  const { rows } = await database.query('select password_hash from rutea.users where id = $1', [userId]);
  return rows[0]?.password_hash ?? null;
}

async function removeAccount(database, userId, passwordHash) {
  const { rows } = await database.query(`
    with removed as (delete from rutea.users where id = $1 and password_hash = $2 returning id, email),
      logged as (insert into rutea.account_removals (removed_at) select now() from removed)
    select email from removed
  `, [userId, passwordHash]);
  return rows[0]?.email ?? null;
}

module.exports = { listAgentRuns, listIntegrationLogs, getPasswordHash, removeAccount };
