const express = require('express');
const { createPassportRouter } = require('../src/routes/passport.routes');

let server;
let endpoint;
let savedSound;

beforeAll(async () => {
  const database = { query: jest.fn(async (sql, params = []) => {
    if (sql.includes('select * from rutea.user_preferences')) return { rows: [] };
    if (sql.includes('insert into rutea.user_preferences')) {
      savedSound = params[7];
      return { rows: [{ sound_enabled: savedSound, updated_at: new Date().toISOString() }] };
    }
    return { rows: [] };
  }) };
  const app = express();
  app.use(express.json());
  app.use('/api/me', createPassportRouter(database, (req, _res, next) => {
    req.user = { id: '00000000-0000-4000-8000-000000000001', role: 'traveler' };
    next();
  }));
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  endpoint = `http://127.0.0.1:${server.address().port}/api/me/preferences`;
});

afterAll(async () => { await new Promise((resolve) => server.close(resolve)); });

test('sound preference defaults to enabled and persists when disabled', async () => {
  const initial = await fetch(endpoint);
  expect((await initial.json()).preferences.sound_enabled).toBe(true);
  const response = await fetch(endpoint, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ soundEnabled: false }),
  });
  expect(response.status).toBe(200);
  expect(savedSound).toBe(false);
  expect((await response.json()).preferences.sound_enabled).toBe(false);
});
