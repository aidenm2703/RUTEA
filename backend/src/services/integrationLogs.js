async function tracked(database, api, endpoint, operation) {
  const start = Date.now();
  let status = 'ok';
  try { return await operation(); }
  catch (error) { status = String(error.upstreamStatus ?? error.responseCode ?? error.status ?? error.code ?? error.cause?.code ?? 'error'); throw error; }
  finally {
    if (database) await database.query(
      'insert into rutea.integration_logs (api, endpoint, status, ms) values ($1,$2,$3,$4)',
      [api, endpoint, status, Date.now() - start],
    ).catch(() => console.error('No se pudo registrar la integración', api));
  }
}
module.exports = { tracked };
