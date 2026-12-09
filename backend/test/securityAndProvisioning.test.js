const http = require('node:http');
const bcrypt = require('bcrypt');
const { createApp } = require('../src/app');
const { configuredAccounts, provisionAccounts } = require('../scripts/provision-env-accounts');

describe('Security headers and account provisioning', () => {
  test('API sets browser security headers and HSTS behind the Render proxy', async () => {
    const previousRender = process.env.RENDER;
    process.env.RENDER = 'true';
    const database = { query: async () => ({ rows: [] }) };
    const app = createApp(database, { jwtSecret: 'secure-test-secret-that-is-longer-than-32-bytes' });
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/health`, {
        headers: { 'x-forwarded-proto': 'https' },
      });
      expect(response.status).toBe(200);
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(response.headers.get('x-frame-options')).toBe('DENY');
      expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(response.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=(self)');
      expect(response.headers.get('strict-transport-security')).toBe('max-age=31536000');
      expect(response.headers.get('x-powered-by')).toBeNull();
    } finally {
      await new Promise((resolve) => server.close(resolve));
      if (previousRender === undefined) delete process.env.RENDER;
      else process.env.RENDER = previousRender;
    }
  });

  test('bootstrap validates both configured accounts and stores only bcrypt hashes', async () => {
    const env = {
      RUTEA_ADMIN_EMAIL: 'admin@example.com',
      RUTEA_ADMIN_PASSWORD: 'Oak-bridge-velvet-2026!',
      RUTEA_USUARIO_EMAIL: 'user@example.com',
      RUTEA_USUARIO_PASSWORD: 'River-trail-copper-2026!',
    };
    const accounts = configuredAccounts(env);
    const statements = [];
    const database = {
      async connect() {
        return {
          async query(sql, params = []) {
            statements.push({ sql, params });
            if (sql.includes('insert into rutea.users')) return { rows: [{ email: params[1], role: params[3] }] };
            return { rows: [] };
          },
          release() {},
        };
      },
    };

    const result = await provisionAccounts(database, accounts);
    const inserts = statements.filter(({ sql }) => sql.includes('insert into rutea.users'));
    expect(result.map(({ role }) => role)).toEqual(['admin', 'traveler']);
    expect(inserts).toHaveLength(2);
    expect(await bcrypt.compare(env.RUTEA_ADMIN_PASSWORD, inserts[0].params[2])).toBe(true);
    expect(await bcrypt.compare(env.RUTEA_USUARIO_PASSWORD, inserts[1].params[2])).toBe(true);
    expect(inserts[0].params[2]).not.toBe(env.RUTEA_ADMIN_PASSWORD);
    expect(inserts[1].params[2]).not.toBe(env.RUTEA_USUARIO_PASSWORD);
    expect(statements.some(({ sql }) => sql === 'commit')).toBe(true);
  });

  test('bootstrap rejects short or duplicate credentials before touching the database', () => {
    expect(() => configuredAccounts({
      RUTEA_ADMIN_EMAIL: 'admin@example.com',
      RUTEA_ADMIN_PASSWORD: 'short',
      RUTEA_USUARIO_EMAIL: 'user@example.com',
      RUTEA_USUARIO_PASSWORD: 'River-trail-copper-2026!',
    })).toThrow(/16 y 72 bytes/);
    expect(() => configuredAccounts({
      RUTEA_ADMIN_EMAIL: 'same@example.com',
      RUTEA_ADMIN_PASSWORD: 'Oak-bridge-velvet-2026!',
      RUTEA_USUARIO_EMAIL: 'same@example.com',
      RUTEA_USUARIO_PASSWORD: 'River-trail-copper-2026!',
    })).toThrow(/deben ser distintos/);
  });

  test('bootstrap acepta un correo en RUTEA_ADMIN_EMAILS, pero rechaza una lista ambigua', () => {
    const base = {
      RUTEA_ADMIN_PASSWORD: 'Oak-bridge-velvet-2026!',
      RUTEA_USUARIO_EMAIL: 'user@example.com',
      RUTEA_USUARIO_PASSWORD: 'River-trail-copper-2026!',
    };
    expect(configuredAccounts({ ...base, RUTEA_ADMIN_EMAILS: 'admin@example.com' })[0].email).toBe('admin@example.com');
    expect(() => configuredAccounts({ ...base, RUTEA_ADMIN_EMAILS: 'admin@example.com,second@example.com' }))
      .toThrow(/Define RUTEA_ADMIN_EMAIL/);
  });
});
