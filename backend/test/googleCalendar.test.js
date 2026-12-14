const {
  createGoogleCalendarService,
  parseEncryptionKey,
  encryptToken,
  decryptToken,
  eventPayload,
} = require('../src/services/googleCalendarService');

const encryptionKey = Buffer.alloc(32, 17).toString('base64');
const env = {
  GOOGLE_CLIENT_ID: '1234567890-test.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'test-client-secret',
  GOOGLE_CALENDAR_REDIRECT_URI: 'http://127.0.0.1:3000/api/google-calendar/callback',
  GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY: encryptionKey,
  GOOGLE_CALENDAR_FRONTEND_URL: 'http://localhost:5173',
};

test('encrypts refresh tokens with authenticated AES-256-GCM and rejects malformed keys', () => {
  const key = parseEncryptionKey(encryptionKey);
  const encrypted = encryptToken('refresh-token-fixture', key);
  expect(encrypted).not.toContain('refresh-token-fixture');
  expect(decryptToken(encrypted, key)).toBe('refresh-token-fixture');
  expect(parseEncryptionKey('too-short')).toBeNull();
  expect(() => decryptToken(encrypted, Buffer.alloc(32, 18))).toThrow();
});

test('builds a timed Costa Rica calendar event from an itinerary stop', () => {
  const event = eventPayload({ title: 'Fin de semana', start_date: '2026-12-14', province_name: 'Alajuela' }, {
    day_number: 2,
    planned_time: '23:30:00',
    place_name: 'La Fortuna',
    notes: 'Llegar temprano',
  });
  expect(event).toMatchObject({
    summary: 'Fin de semana: La Fortuna',
    location: 'La Fortuna, Alajuela, Costa Rica',
    start: { dateTime: '2026-12-15T23:30:00', timeZone: 'America/Costa_Rica' },
    end: { dateTime: '2026-12-16T00:30:00', timeZone: 'America/Costa_Rica' },
  });
});

test('uses one-time state and creates a future itinerary event after Calendar consent', async () => {
  const stateHashes = new Set();
  const mappings = [];
  let connection = null;
  const userId = '00000000-0000-4000-8000-000000000001';
  const tripId = '00000000-0000-4000-8000-000000000002';
  const stopId = '00000000-0000-4000-8000-000000000003';
  const database = {
    async query(sql, params = []) {
      if (sql.includes('delete from rutea.google_calendar_oauth_states where expires_at')) return { rows: [] };
      if (sql.includes('insert into rutea.google_calendar_oauth_states')) { stateHashes.add(params[0]); return { rows: [] }; }
      if (sql.includes('insert into rutea.integration_logs')) return { rows: [] };
      if (sql.includes('delete from rutea.google_calendar_oauth_states') && sql.includes('returning user_id')) {
        const [hash] = params;
        if (!stateHashes.delete(hash)) return { rows: [] };
        return { rows: [{ user_id: userId }] };
      }
      if (sql.includes('select refresh_token_ciphertext from rutea.google_calendar_connections')) {
        return { rows: connection ? [connection] : [] };
      }
      if (sql.includes('insert into rutea.google_calendar_connections')) {
        connection = { refresh_token_ciphertext: params[1] };
        return { rows: [] };
      }
      if (sql.includes('select id from rutea.trips where user_id')) return { rows: [{ id: tripId }] };
      if (sql.includes('from rutea.trips t left join rutea.provinces')) {
        return { rows: [{ id: tripId, title: 'Visita de prueba', start_date: '2099-12-14', end_date: '2099-12-14', province_name: 'Alajuela' }] };
      }
      if (sql.includes('select s.id as stop_id')) {
        return { rows: [{ stop_id: stopId, day_number: 1, planned_time: '09:00:00', place_name: 'La Fortuna', notes: null }] };
      }
      if (sql.includes('select stop_id, google_event_id')) return { rows: mappings.slice() };
      if (sql.includes('insert into rutea.google_calendar_events')) {
        mappings.push({ stop_id: params[0], google_event_id: params[3] });
        return { rows: [] };
      }
      throw new Error(`Unexpected database query: ${sql}`);
    },
  };
  const realFetch = global.fetch;
  const requests = [];
  global.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url).includes('oauth2.googleapis.com/token')) {
      const body = new URLSearchParams(options.body);
      return Response.json(body.get('grant_type') === 'authorization_code'
        ? { access_token: 'short-access-token', refresh_token: 'long-refresh-token', expires_in: 3600 }
        : { access_token: 'refreshed-access-token', expires_in: 3600 });
    }
    if (String(url) === 'https://www.googleapis.com/calendar/v3/calendars/primary/events') {
      return Response.json({ id: 'google-event-123' });
    }
    throw new Error('Unexpected Google endpoint');
  };

  try {
    const service = createGoogleCalendarService(database, env);
    const { url } = await service.connect(userId);
    const authorization = new URL(url);
    expect(authorization.searchParams.get('access_type')).toBe('offline');
    expect(authorization.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/calendar.events');
    const state = authorization.searchParams.get('state');
    expect(stateHashes.has(require('node:crypto').createHash('sha256').update(state).digest('hex'))).toBe(true);

    const outcome = await service.callback('one-time-code', state);
    expect(outcome).toMatchObject({ userId, synced: 1, failed: 0 });
    expect(connection.refresh_token_ciphertext).not.toContain('long-refresh-token');
    expect(mappings).toEqual([{ stop_id: stopId, google_event_id: 'google-event-123' }]);
    const insert = requests.find(({ url: target }) => target.endsWith('/events'));
    expect(JSON.parse(insert.options.body)).toMatchObject({
      summary: 'Visita de prueba: La Fortuna',
      start: { timeZone: 'America/Costa_Rica' },
    });
    expect(stateHashes.size).toBe(0);
  } finally {
    global.fetch = realFetch;
  }
});
