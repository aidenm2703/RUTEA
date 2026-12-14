const { randomBytes, createHash, createCipheriv, createDecipheriv } = require('node:crypto');
const { tracked } = require('./integrationLogs');

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const TIME_ZONE = 'America/Costa_Rica';

function parseEncryptionKey(value) {
  const input = String(value || '').trim();
  if (/^[a-f\d]{64}$/i.test(input)) return Buffer.from(input, 'hex');
  const decoded = Buffer.from(input, 'base64');
  return decoded.length === 32 ? decoded : null;
}

function encryptToken(value, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64url')).join('.');
}

function decryptToken(value, key) {
  const [ivPart, tagPart, ciphertextPart] = String(value).split('.');
  if (!ivPart || !tagPart || !ciphertextPart) throw new Error('El token de Google Calendar no tiene un formato válido.');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivPart, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}

function hashState(state) {
  return createHash('sha256').update(state).digest('hex');
}

function addDays(isoDate, days) {
  const date = new Date(`${String(isoDate).slice(0, 10)}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + Number(days));
  return date.toISOString().slice(0, 10);
}

function addMinutes(date, time, minutes) {
  const [hour, minute] = String(time || '09:00').slice(0, 5).split(':').map(Number);
  const total = hour * 60 + minute + minutes;
  return { date: addDays(date, Math.floor(total / 1440)), time: `${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}` };
}

function eventPayload(trip, stop) {
  const date = addDays(trip.start_date, Number(stop.day_number) - 1);
  const time = String(stop.planned_time || '09:00').slice(0, 5);
  const end = addMinutes(date, time, 60);
  const title = stop.place_name || stop.custom_name || 'Parada';
  return {
    summary: `${trip.title}: ${title}`.slice(0, 250),
    description: [stop.notes, 'Itinerario sincronizado desde RUTEA'].filter(Boolean).join('\n').slice(0, 8000),
    location: [title, trip.province_name, 'Costa Rica'].filter(Boolean).join(', ').slice(0, 1000),
    start: { dateTime: `${date}T${time}:00`, timeZone: TIME_ZONE },
    end: { dateTime: `${end.date}T${end.time}:00`, timeZone: TIME_ZONE },
  };
}

function createGoogleCalendarService(database, env = process.env) {
  const key = parseEncryptionKey(env.GOOGLE_CALENDAR_TOKEN_ENCRYPTION_KEY);
  const clientId = env.GOOGLE_CLIENT_ID?.trim() || '';
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() || '';
  const redirectUri = env.GOOGLE_CALENDAR_REDIRECT_URI?.trim() || '';
  const configured = Boolean(key && clientId && clientSecret && redirectUri);
  const accessTokens = new Map();

  function assertConfigured() {
    if (!configured) throw new Error('Falta configurar Google Calendar en el backend.');
  }

  async function requestJson(url, options = {}) {
    const parsedUrl = new URL(url);
    const endpoint = parsedUrl.pathname.includes('/events/') ? '/calendar/v3/calendars/primary/events/:id'
      : parsedUrl.pathname.includes('/events') ? '/calendar/v3/calendars/primary/events'
        : '/token';
    return tracked(database, 'Google Calendar', endpoint, async () => {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error('Google Calendar rechazó la solicitud.');
        error.status = response.status;
        error.code = payload.error?.status || payload.error || 'google_calendar_error';
        throw error;
      }
      return payload;
    });
  }

  async function exchangeCode(code) {
    return requestJson(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
  }

  async function getAccessToken(userId) {
    const cached = accessTokens.get(userId);
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;
    const { rows: [connection] } = await database.query(
      'select refresh_token_ciphertext from rutea.google_calendar_connections where user_id = $1',
      [userId],
    );
    if (!connection) return null;
    const refreshToken = decryptToken(connection.refresh_token_ciphertext, key);
    const tokens = await requestJson(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    accessTokens.set(userId, { value: tokens.access_token, expiresAt: Date.now() + Number(tokens.expires_in || 3600) * 1000 });
    return tokens.access_token;
  }

  async function googleEventRequest(accessToken, method, eventId, payload) {
    const url = eventId ? `${EVENTS_URL}/${encodeURIComponent(eventId)}` : EVENTS_URL;
    return requestJson(url, {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      ...(payload && { body: JSON.stringify(payload) }),
    });
  }

  async function syncTrip(userId, tripId) {
    assertConfigured();
    const accessToken = await getAccessToken(userId);
    if (!accessToken) return { status: 'not_connected', synced: 0 };
    const { rows: [trip] } = await database.query(`
      select t.id, t.title, t.start_date, t.end_date, p.name as province_name
      from rutea.trips t left join rutea.provinces p on p.slug = t.province_slug
      where t.id = $1 and t.user_id = $2
    `, [tripId, userId]);
    if (!trip) return { status: 'trip_not_found', synced: 0 };
    const { rows: stops } = await database.query(`
      select s.id as stop_id, s.day_number, s.planned_time, s.notes, s.custom_name, p.name as place_name
      from rutea.trip_stops s left join rutea.places p on p.slug = s.place_slug
      where s.trip_id = $1 order by s.day_number, s.stop_order
    `, [tripId]);
    const { rows: mappings } = await database.query(
      'select stop_id, google_event_id from rutea.google_calendar_events where user_id = $1 and trip_id = $2',
      [userId, tripId],
    );
    const mappedByStop = new Map(mappings.map((row) => [row.stop_id, row.google_event_id]));
    const stopIds = new Set(stops.map((stop) => stop.stop_id));
    let synced = 0;

    for (const [stopId, eventId] of mappedByStop) {
      if (stopIds.has(stopId)) continue;
      await googleEventRequest(accessToken, 'DELETE', eventId).catch((error) => {
        if (error.status !== 404) throw error;
      });
      await database.query('delete from rutea.google_calendar_events where stop_id = $1 and user_id = $2', [stopId, userId]);
    }

    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: TIME_ZONE }).format(new Date());
    for (const stop of stops) {
      const date = addDays(trip.start_date, Number(stop.day_number) - 1);
      const existingId = mappedByStop.get(stop.stop_id);
      if (date < today && !existingId) continue;
      let result;
      if (existingId) {
        try {
          result = await googleEventRequest(accessToken, 'PUT', existingId, eventPayload(trip, stop));
        } catch (error) {
          if (error.status !== 404) throw error;
        }
      }
      if (!result) result = await googleEventRequest(accessToken, 'POST', null, eventPayload(trip, stop));
      await database.query(`
        insert into rutea.google_calendar_events (stop_id, trip_id, user_id, google_event_id, updated_at)
        values ($1, $2, $3, $4, now())
        on conflict (stop_id) do update set google_event_id = excluded.google_event_id, updated_at = now()
      `, [stop.stop_id, tripId, userId, result.id]);
      synced += 1;
    }
    return { status: 'synced', synced };
  }

  async function syncUser(userId) {
    const { rows } = await database.query(
      'select id from rutea.trips where user_id = $1 and end_date >= $2 order by start_date',
      [userId, new Intl.DateTimeFormat('sv-SE', { timeZone: TIME_ZONE }).format(new Date())],
    );
    let synced = 0;
    let failed = 0;
    for (const trip of rows) {
      try { synced += (await syncTrip(userId, trip.id)).synced; }
      catch { failed += 1; }
    }
    return { synced, failed };
  }

  async function connect(userId) {
    assertConfigured();
    const state = randomBytes(32).toString('base64url');
    await database.query('delete from rutea.google_calendar_oauth_states where expires_at < now()');
    await database.query(
      'insert into rutea.google_calendar_oauth_states (state_hash, user_id, expires_at) values ($1, $2, now() + interval \'10 minutes\')',
      [hashState(state), userId],
    );
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: CALENDAR_SCOPE,
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: 'consent',
      state,
    }).toString();
    return { url: url.href };
  }

  async function callback(code, state) {
    assertConfigured();
    if (typeof code !== 'string' || code.length > 4096 || typeof state !== 'string' || state.length > 512) {
      throw new Error('La respuesta de Google está incompleta.');
    }
    const { rows: [record] } = await database.query(`
      delete from rutea.google_calendar_oauth_states
      where state_hash = $1 and expires_at > now()
      returning user_id
    `, [hashState(state)]);
    if (!record) throw new Error('La autorización de Google venció. Intenta conectar de nuevo.');
    const tokens = await exchangeCode(code);
    const { rows: [existing] } = await database.query(
      'select refresh_token_ciphertext from rutea.google_calendar_connections where user_id = $1',
      [record.user_id],
    );
    const refreshToken = tokens.refresh_token || (existing && decryptToken(existing.refresh_token_ciphertext, key));
    if (!refreshToken) throw new Error('Google no entregó permiso para sincronizar en segundo plano. Vuelve a autorizar y acepta Calendar.');
    await database.query(`
      insert into rutea.google_calendar_connections (user_id, refresh_token_ciphertext, calendar_id, connected_at, updated_at)
      values ($1, $2, 'primary', now(), now())
      on conflict (user_id) do update set refresh_token_ciphertext = excluded.refresh_token_ciphertext,
        calendar_id = 'primary', updated_at = now()
    `, [record.user_id, encryptToken(refreshToken, key)]);
    accessTokens.delete(record.user_id);
    const sync = await syncUser(record.user_id);
    return { userId: record.user_id, ...sync };
  }

  async function status(userId) {
    const { rows: [row] } = await database.query(
      'select connected_at from rutea.google_calendar_connections where user_id = $1', [userId],
    );
    return { enabled: configured, connected: Boolean(row), connectedAt: row?.connected_at || null, calendar: 'primary' };
  }

  async function disconnect(userId) {
    if (configured) {
      const { rows } = await database.query(
        'select google_event_id from rutea.google_calendar_events where user_id = $1', [userId],
      );
      try {
        const accessToken = await getAccessToken(userId);
        if (accessToken) for (const row of rows) {
          await googleEventRequest(accessToken, 'DELETE', row.google_event_id).catch((error) => {
            if (error.status !== 404) throw error;
          });
        }
      } catch { /* The user can still revoke the local connection if Google is unavailable. */ }
    }
    accessTokens.delete(userId);
    await database.query('delete from rutea.google_calendar_connections where user_id = $1', [userId]);
    await database.query('delete from rutea.google_calendar_events where user_id = $1', [userId]);
    await database.query('delete from rutea.google_calendar_oauth_states where user_id = $1', [userId]);
    return { disconnected: true };
  }

  function frontendUrl(result) {
    const base = env.GOOGLE_CALENDAR_FRONTEND_URL?.trim()
      || (env.NODE_ENV === 'production' ? env.PUBLIC_APP_URL?.trim() : '')
      || 'http://localhost:5173';
    const url = new URL('/', base);
    url.searchParams.set('calendar', result);
    url.hash = 'vista=viajes';
    return url.href;
  }

  async function removeTrip(userId, tripId) {
    const { rows } = await database.query(
      'select google_event_id from rutea.google_calendar_events where user_id = $1 and trip_id = $2',
      [userId, tripId],
    );
    if (rows.length && configured) {
      const accessToken = await getAccessToken(userId);
      if (accessToken) for (const row of rows) {
        await googleEventRequest(accessToken, 'DELETE', row.google_event_id).catch((error) => {
          if (error.status !== 404) throw error;
        });
      }
    }
    await database.query('delete from rutea.google_calendar_events where user_id = $1 and trip_id = $2', [userId, tripId]);
    return { removed: rows.length };
  }

  return { configured, connect, callback, status, syncTrip, syncUser, removeTrip, disconnect, frontendUrl };
}

module.exports = { createGoogleCalendarService, parseEncryptionKey, encryptToken, decryptToken, eventPayload, addDays };
