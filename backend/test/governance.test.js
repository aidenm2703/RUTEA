const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const nodemailer = require('nodemailer');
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
    BREVO_SMTP_USER: 'smtp@example.invalid',
    BREVO_SMTP_KEY: 'testing-only',
    MAIL_FROM: 'rutea@example.invalid',
    N8N_RUTEA_SECRET: workflowSecret,
    INTERNAL_API_KEY: workflowSecret,
    BCCR_API_TOKEN: 'local-test-bccr-token',
    REQUIRE_EMAIL_VERIFICATION: 'true',
  });
  db = new PGlite();
  for (const file of ['catalogo-schema.sql', 'catalogo-seed.sql', 'cantones.sql', 'catalogo-ampliacion.sql',
    'pasaporte.sql', 'catalogo-filtros-agentes.sql', 'catalogo-atributos.sql', 'catalogo-google-id.sql',
    'resenas.sql', 'gobernanza.sql', 'tipo-cambio.sql', 'integraciones.sql']) {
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
  jest.spyOn(nodemailer, 'createTransport').mockReturnValue({
    sendMail: async ({ subject, text }) => {
      const type = subject.startsWith('Confirma') ? 'verify' : 'reset';
      const link = text.split('\n')[1];
      pending.get(type)?.(new URLSearchParams(new URL(link).hash.slice(1)).get('codigo'));
    },
  });
  const codeFor = (type) => new Promise((resolveCode) => pending.set(type, resolveCode));
  const login = (password) => call('auth/login', 'POST', { email, password });
  const form = { email, password: originalPassword, displayName: 'Viajero' };
  expect((await call('auth/register', 'POST', form)).status).toBe(400);
  const verify = codeFor('verify');
  expect((await call('auth/register', 'POST', { ...form, acceptTerms: true })).status).toBe(201);
  expect((await login(originalPassword)).status).toBe(403);
  const expiredToken = await verify;
  await db.query("update rutea.auth_challenges set expires_at = now() - interval '1 second' where purpose = 'verify'");
  expect((await call('auth/verify', 'POST', { token: expiredToken })).status).toBe(400);
  const resend = codeFor('verify');
  expect((await call('auth/verify/resend', 'POST', { email })).status).toBe(200);
  const verifyBody = { purpose: 'verify', token: await resend };
  expect((await call('auth/verify', 'POST', verifyBody)).status).toBe(200);
  expect((await call('auth/verify', 'POST', verifyBody)).status).toBe(400);
  const account = await login(originalPassword);
  expect(account.status).toBe(200);
  const loginToken = account.data.accessToken;
  expect((await call('me/profile', 'GET', undefined, loginToken)).status).toBe(200);
  expect((await call('auth/logout', 'POST', undefined, loginToken)).data).toEqual({ status: 'logged_out', allSessionsRevoked: true });
  expect((await call('me/profile', 'GET', undefined, loginToken)).status).toBe(401);
  token = (await login(originalPassword)).data.accessToken;
  expect((await call('governance/audit/agents')).status).toBe(403);
  expect((await call('governance/audit/integrations')).status).toBe(403);
  await db.query("update rutea.users set role = 'auditor' where email = $1", [email]);
  await db.query("insert into rutea.ai_agent_runs (user_id, agent_slug, status, duration_ms) select id, 'presupuesto', 'ok', 100 from rutea.users where email = $1", [email]);
  expect((await call('governance/audit/agents')).data.runs).toMatchObject([{ agent_slug: 'presupuesto', duration_ms: 100 }]);
  expect((await call('governance/audit/integrations')).data.logs).toEqual(expect.arrayContaining([expect.objectContaining({ api: 'Brevo', endpoint: 'smtp/send' })]));
  const reset = codeFor('reset');
  expect((await call('auth/forgot', 'POST', { email })).status).toBe(200);
  const password = 'local-reset-password-only';
  expect((await call('auth/reset', 'POST', { token: await reset, password })).status).toBe(200);
  expect((await call('me/profile')).status).toBe(401);
  token = (await login(password)).data.accessToken;
  expect((await call('governance/account', 'DELETE', { confirmation: 'ELIMINAR', password: originalPassword })).status).toBe(403);
  expect((await call('governance/account', 'DELETE', { confirmation: 'ELIMINAR', password })).status).toBe(200);
  expect((await call('me/profile')).status).toBe(401);
  expect((await db.query('select user_id from rutea.ai_agent_runs')).rows).toEqual([{ user_id: null }]);
  expect((await db.query('select count(*)::int from rutea.account_removals')).rows).toEqual([{ count: 1 }]);
});

test('refreshes from Hacienda and returns the last stored rate as stale on failure', async () => {
  expect((await call('internal/exchange-rate/refresh', 'POST', null, 'incorrect')).status).toBe(401);
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValue(Response.json({
    compra: { fecha: date, valor: 439 }, venta: { fecha: date, valor: 445 },
  }));
  const fresh = await call('internal/exchange-rate/refresh', 'POST', null, workflowSecret);
  expect(fresh.status).toBe(200);
  expect(fresh.data.rate).toMatchObject({ compra: 439, venta: 445, stale: false });
  fetch.mockRejectedValue(new Error('offline'));
  const fallback = await call('internal/exchange-rate/refresh', 'POST', null, workflowSecret);
  expect(fallback.status).toBe(200);
  expect(fallback.data.rate).toEqual({ ...fresh.data.rate, stale: true });
});
