const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const { createApp } = require('../src/app');

jest.setTimeout(25000);
const sql = resolve(__dirname, '../../database');
const secret = 'local-test-secret-only-for-validation';
const workflowSecret = 'workflow-secret-only-for-local-test';
const email = 'tester@example.invalid';
const originalPassword = 'local-temporary-test-only';
let db;
let server;
let origin;
let previousEnv;
let token;
const realFetch = global.fetch;

async function call(path, method = 'GET', body, auth = token) {
  const response = await realFetch(origin + '/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: 'Bearer ' + auth }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json() };
}

beforeAll(async () => {
  previousEnv = { ...process.env };
  Object.assign(process.env, {
    PUBLIC_APP_URL: 'https://rutea.example',
    N8N_WELCOME_WEBHOOK: 'https://n8n.example/welcome',
    N8N_RUTEA_SECRET: workflowSecret,
    BCCR_API_TOKEN: 'local-test-bccr-token',
    REQUIRE_EMAIL_VERIFICATION: 'true',
  });
  db = new PGlite();
  for (const file of ['catalogo-schema.sql', 'catalogo-seed.sql', 'cantones.sql', 'catalogo-ampliacion.sql',
    'pasaporte.sql', 'catalogo-filtros-agentes.sql', 'catalogo-atributos.sql', 'catalogo-google-id.sql',
    'resenas.sql', 'gobernanza.sql', 'tipo-cambio.sql']) {
    await db.exec(readFileSync(resolve(sql, file), 'utf8'));
  }
  await new Promise((done) => {
    server = createApp(db, { jwtSecret: secret, allowRegistration: true }).listen(0, '127.0.0.1', done);
  });
  origin = 'http://127.0.0.1:' + server.address().port;
});

afterEach(() => jest.restoreAllMocks());
afterAll(async () => {
  if (server) await new Promise((done) => server.close(done));
  if (db) await db.close();
  process.env = previousEnv;
});

test('validates consent, verifies and resets by single-use email, enforces roles and deletes the account', async () => {
  const pending = new Map();
  jest.spyOn(global, 'fetch').mockImplementation(async (_url, options) => {
    const { type, link } = JSON.parse(options.body);
    pending.get(type)(new URLSearchParams(new URL(link).hash.slice(1)).get('codigo'));
    return new Response(null, { status: 200 });
  });
  const codeFor = (type) => new Promise((resolveCode) => pending.set(type, resolveCode));
  const login = (password) => call('auth/login', 'POST', { email, password });
  const form = { email, password: originalPassword, displayName: 'Viajero' };
  expect((await call('auth/register', 'POST', form)).status).toBe(400);
  const verify = codeFor('verify');
  expect((await call('auth/register', 'POST', { ...form, acceptTerms: true })).status).toBe(201);
  expect((await login(originalPassword)).status).toBe(403);
  const verifyBody = { purpose: 'verify', token: await verify };
  expect((await call('auth/email/confirm', 'POST', verifyBody)).status).toBe(200);
  expect((await call('auth/email/confirm', 'POST', verifyBody)).status).toBe(400);
  const account = await login(originalPassword);
  expect(account.status).toBe(200);
  token = account.data.accessToken;
  expect((await call('governance/audit/agents')).status).toBe(403);
  await db.query("update rutea.users set role = 'auditor' where email = $1", [email]);
  await db.query("insert into rutea.ai_agent_runs (user_id, agent_slug, status, duration_ms) select id, 'presupuesto', 'ok', 100 from rutea.users where email = $1", [email]);
  expect((await call('governance/audit/agents')).data.runs).toMatchObject([{ agent_slug: 'presupuesto', duration_ms: 100 }]);
  const reset = codeFor('reset');
  expect((await call('auth/email/request', 'POST', { email, purpose: 'reset' })).status).toBe(200);
  const password = 'local-reset-password-only';
  expect((await call('auth/email/confirm', 'POST', { purpose: 'reset', token: await reset, password })).status).toBe(200);
  expect((await call('me/profile')).status).toBe(401);
  token = (await login(password)).data.accessToken;
  expect((await call('governance/account', 'DELETE', { confirmation: 'ELIMINAR', password: originalPassword })).status).toBe(403);
  expect((await call('governance/account', 'DELETE', { confirmation: 'ELIMINAR', password })).status).toBe(200);
  expect((await call('me/profile')).status).toBe(401);
  expect((await db.query('select user_id from rutea.ai_agent_runs')).rows).toEqual([{ user_id: null }]);
  expect((await db.query('select count(*)::int from rutea.account_removals')).rows).toEqual([{ count: 1 }]);
});

test('refreshes a paired official rate and serves the last stored rate on a provider failure', async () => {
  const failed = await call('exchange/refresh', 'POST', null, 'incorrect');
  expect(failed.status).toBe(401);
  const fetch = jest.spyOn(global, 'fetch').mockImplementation(async (resource) => {
    const url = new URL(resource);
    const code = url.pathname.split('/').at(-2);
    const date = url.searchParams.get('fechaFin').replaceAll('/', '-');
    return Response.json({ estado: true, datos: [{ codigoIndicador: code, series: [
      { fecha: date, valorDatoPorPeriodo: code === '317' ? 499.25 : 505.6 },
    ] }] });
  });
  const fresh = await call('exchange/refresh', 'POST', null, workflowSecret);
  expect(fresh.status).toBe(200);
  expect(fresh.data.rate).toMatchObject({ buy: 499.25, sell: 505.6, stale: false });
  fetch.mockRejectedValue(new Error('offline'));
  const fallback = await call('exchange/refresh', 'POST', null, workflowSecret);
  expect(fallback.status).toBe(502);
  expect(fallback.data.rate).toEqual(fresh.data.rate);
});
