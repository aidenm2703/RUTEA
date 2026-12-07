const { tracked } = require('./integrationLogs');
const { cachedExternal } = require('./externalCache');

const MCJ_LIST_URL = 'https://agenda.mcj.go.cr/listado-eventos';
const TICKETMASTER_URL = 'https://app.ticketmaster.com/discovery/v2/events.json';
const TTL_MS = 2 * 60 * 60 * 1000;

function inferProvinceSlug(text = '', lat = null, lon = null) {
  const norm = text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  if (/limon|puerto viejo|talamanca|pococi|guapiles|cahuita|siquirres/.test(norm)) return 'limon';
  if (/guanacaste|nicoya|liberia|santa cruz|tamarindo|bagaces|canas|tiliran/.test(norm)) return 'guanacaste';
  if (/puntarenas|quepos|cobano|jaco|osa|golfito|perez zeledon|monteverde|esparza/.test(norm)) return 'puntarenas';
  if (/cartago|turrialba|orosi|paraiso|tres rios/.test(norm)) return 'cartago';
  if (/heredia|barva|santo domingo|san rafael|sarapiqui|flores|belen/.test(norm)) return 'heredia';
  if (/alajuela|grecia|san carlos|san ramon|naranjo|palmares|atenas|poas|zarcero/.test(norm)) return 'alajuela';
  if (/san jose|pavas|escazu|curridabat|desamparados|san pedro|montes de oca|goicoechea|sabana|melico|teatro nacional/.test(norm)) return 'san-jose';
  if (lat != null && lon != null && lon > -83.6 && lat > 9.5) return 'limon';
  return 'san-jose';
}

function inferEventCategory(title = '') {
  const t = title.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  if (/concierto|recital|sinfonic|musica|banda|coro/.test(t)) return 'concert';
  if (/festival|carnaval|desfile/.test(t)) return 'festival';
  if (/feria|artesania|mercado/.test(t)) return 'fair';
  if (/exposicion|galeria|museo|fotograf/.test(t)) return 'exhibition';
  if (/ninos|infantil|familiar|posada|navid/.test(t)) return 'family';
  return 'culture';
}

function parseMcjHtml(html) {
  const events = [];
  const seen = new Set();
  // Next.js RSC stream contains schema_event JSON blocks; decode escaped quotes safely.
  const unescaped = html.replace(/\\"/g, '"');
  const slugMatches = [...unescaped.matchAll(/https:\/\/www\.mcj\.go\.cr\/evento\/([a-z0-9-]+)/gi)];
  for (const m of slugMatches) {
    const slug = m[1];
    if (seen.has(slug)) continue;
    const idx = m.index;
    const windowSlice = unescaped.slice(Math.max(0, idx - 2500), idx + 1500);
    const startMatch = windowSlice.match(/"name":"startDate","content":"([^"]+)"/);
    const endMatch = windowSlice.match(/"name":"endDate","content":"([^"]+)"/);
    const nameMatch = windowSlice.match(/"name":"name","content":"((?:[^"\\]|\\.)+)"/);
    const descMatch = windowSlice.match(/"name":"description","content":"((?:[^"\\]|\\.){10,500})"/);
    const locMatch = windowSlice.match(/"name":"location","content":\{"@type":"Place","name":"([^"]*)"(?:,"geo":\{"@type":"GeoCoordinates","latitude":"([^"]+)","longitude":"([^"]+)"\})?/);
    const cleanJsonText = (s) => s.replace(/\\"/g, '"').replace(/\\\\/g, '').replace(/\\r|\\n/g, ' ').replace(/\s+/g, ' ').trim();
    const title = nameMatch?.[1] ? cleanJsonText(nameMatch[1]) : slug.replace(/-/g, ' ');
    const venue = locMatch?.[1] || 'Espacio cultural MCJ';
    const rawDesc = descMatch?.[1] ? cleanJsonText(descMatch[1]) : '';
    const startDate = startMatch?.[1]?.slice(0, 10);
    const endDate = endMatch?.[1]?.slice(0, 10) || startDate;
    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) continue;
    seen.add(slug);
    const lat = locMatch?.[2] ? Number(locMatch[2]) : null;
    const lon = locMatch?.[3] ? Number(locMatch[3]) : null;
    events.push({
      slug: `mcj-${slug}`.slice(0, 120),
      title,
      category: inferEventCategory(title),
      province_slug: inferProvinceSlug(`${title} ${venue}`, lat, lon),
      canton_code: null,
      venue,
      latitude: Number.isFinite(lat) ? lat : null,
      longitude: Number.isFinite(lon) ? lon : null,
      start_date: startDate,
      end_date: endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? endDate : startDate,
      is_free: /sinem|gratuit|entrada libre|biblioteca/i.test(`${title} ${venue} ${rawDesc}`) ? true : null,
      price_notes: /gratuit|entrada libre/i.test(rawDesc) ? 'Entrada gratuita según agenda MCJ' : 'Consultar condiciones con el Ministerio de Cultura y Juventud',
      family_friendly: true,
      description: rawDesc || `Actividad registrada en la agenda oficial del Ministerio de Cultura y Juventud (${venue}).`,
      source_name: 'Agenda MCJ',
      source_url: `https://agenda.mcj.go.cr/evento/${slug}`,
    });
  }
  return events.slice(0, 30);
}

function stripMarkup(value = '') {
  return String(value).replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&#8217;|&rsquo;/gi, '’').replace(/&#8211;|&ndash;/gi, '–')
    .replace(/\s+/g, ' ').trim();
}

function eventItems(payload) {
  if (Array.isArray(payload)) return payload;
  for (const value of [payload?.events, payload?.results, payload?.data, payload?._embedded?.events]) {
    if (Array.isArray(value)) return value;
    if (Array.isArray(value?.events)) return value.events;
  }
  return [];
}

function eventDate(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

function parseConfiguredEvents(payload, sourceName) {
  return eventItems(payload).slice(0, 100).flatMap((item) => {
    const title = stripMarkup(item?.name ?? item?.title?.rendered ?? item?.title ?? item?.event_name ?? item?.eventName ?? '');
    const venueValue = item?.venue?.venue?.name ?? item?.venue?.name ?? item?.venue?.title?.rendered
      ?? item?.location?.name ?? item?.location ?? item?.place?.name ?? '';
    const venue = stripMarkup(typeof venueValue === 'object' ? venueValue?.venue : venueValue) || 'Lugar por confirmar';
    const startDate = eventDate(item?.start_date ?? item?.startDate ?? item?.start?.localDate
      ?? item?.date_start ?? item?.date ?? item?.start_time ?? item?.start);
    if (!title || !startDate) return [];
    const endDate = eventDate(item?.end_date ?? item?.endDate ?? item?.end?.localDate ?? item?.date_end) ?? startDate;
    const description = stripMarkup(item?.description?.rendered ?? item?.description ?? item?.excerpt?.rendered ?? item?.excerpt ?? '');
    const cost = item?.cost ?? item?.price ?? item?.price_note ?? item?.ticket_cost;
    const free = item?.is_free ?? item?.free ?? (cost === 0 || /^(gratis|free|0(?:\.0+)?(?:\s|$))/i.test(String(cost ?? '').trim())
      ? true : cost != null && String(cost).trim() !== '' ? false : null);
    const link = item?.url ?? item?.website ?? item?.permalink ?? item?.link ?? item?.event_url;
    const id = item?.id ?? item?.slug ?? `${title}-${startDate}`;
    const province = item?.province_slug ?? item?.province ?? item?.province_name ?? item?.address?.province ?? '';
    const canton = Number(item?.canton_code ?? item?.cantonCode);
    return [{
      slug: `${sourceName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${String(id).replace(/[^a-z0-9-]+/gi, '-').slice(0, 90)}`,
      title,
      category: inferEventCategory(title),
      province_slug: /^[a-z-]{2,30}$/.test(String(province)) ? String(province) : inferProvinceSlug(`${title} ${venue} ${province}`),
      canton_code: Number.isInteger(canton) && canton > 0 ? canton : null,
      venue,
      latitude: Number.isFinite(Number(item?.latitude ?? item?.lat)) ? Number(item.latitude ?? item.lat) : null,
      longitude: Number.isFinite(Number(item?.longitude ?? item?.lon ?? item?.lng)) ? Number(item.longitude ?? item.lon ?? item.lng) : null,
      start_date: startDate,
      end_date: endDate,
      is_free: typeof free === 'boolean' ? free : null,
      price_notes: cost != null && String(cost).trim() ? stripMarkup(cost).slice(0, 180) : 'Consultar condiciones con la organización',
      family_friendly: item?.family_friendly ?? item?.familyFriendly ?? null,
      description: description.slice(0, 1000),
      source_name: sourceName,
      source_url: typeof link === 'string' && /^https:\/\//i.test(link) ? link : 'https://www.google.com/search?q=' + encodeURIComponent(`${title} Costa Rica`),
    }];
  });
}

async function fetchConfiguredEvents(endpoint, sourceName) {
  if (!endpoint) return [];
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error(`URL ${sourceName} inválida`);
  const response = await fetch(url, {
    signal: AbortSignal.timeout(9000),
    headers: { Accept: 'application/json', 'User-Agent': 'RUTEA-CostaRica/1.0' },
  });
  if (!response.ok) throw Object.assign(new Error(`${sourceName} no disponible`), { upstreamStatus: response.status });
  return parseConfiguredEvents(await response.json(), sourceName);
}

async function fetchMcjEvents() {
  const configured = process.env.MCJ_DATA_URL?.trim();
  let baseUrl = MCJ_LIST_URL;
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === 'https:' && !url.username && !url.password) {
        baseUrl = url.pathname.includes('listado-eventos') ? url.href
          : new URL('listado-eventos', `${url.href.replace(/\/+$/, '')}/`).href;
      }
    } catch { /* Use the official agenda endpoint when the local URL is malformed. */ }
  }
  const response = await fetch(baseUrl, {
    signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'RUTEA-CostaRica/1.0' },
  });
  if (!response.ok) throw Object.assign(new Error('Agenda MCJ no disponible'), { upstreamStatus: response.status });
  const html = await response.text();
  return parseMcjHtml(html);
}

async function fetchTicketmasterEvents(apiKey, keyword = '') {
  if (!apiKey) return [];
  const url = new URL(TICKETMASTER_URL);
  url.search = new URLSearchParams({
    apikey: apiKey,
    countryCode: 'CR',
    size: '20',
    sort: 'date,asc',
    ...(keyword ? { keyword } : {}),
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!response.ok) throw Object.assign(new Error('Ticketmaster no disponible'), { upstreamStatus: response.status });
  const payload = await response.json();
  const list = payload._embedded?.events ?? [];
  return list.map((ev) => {
    const venueObj = ev._embedded?.venues?.[0];
    const venueName = venueObj?.name || 'Por confirmar';
    const cityName = venueObj?.city?.name || '';
    const startDate = ev.dates?.start?.localDate || new Date().toISOString().slice(0, 10);
    const minPrice = ev.priceRanges?.[0]?.min;
    return {
      slug: `tm-${ev.id}`,
      title: ev.name,
      category: inferEventCategory(ev.name),
      province_slug: inferProvinceSlug(`${venueName} ${cityName}`),
      canton_code: null,
      venue: [venueName, cityName].filter(Boolean).join(', '),
      start_date: startDate,
      end_date: startDate,
      is_free: minPrice === 0 ? true : minPrice > 0 ? false : null,
      price_notes: minPrice != null ? `Desde ${minPrice} ${ev.priceRanges[0].currency || ''}`.trim() : 'Consultar boletería',
      family_friendly: true,
      description: ev.info || ev.pleaseNote || 'Evento listado en Ticketmaster Costa Rica.',
      source_name: 'Ticketmaster',
      source_url: ev.url || 'https://www.ticketmaster.com/',
    };
  });
}

function createEventsService(database) {
  async function listEvents(filters = {}) {
    const { province, canton, category, freeOnly, familyOnly, search, fromDate, toDate } = filters;
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());

    // 1. Curated DB events
    const dbRows = database ? (await database.query('select * from rutea.events where end_date >= $1 order by start_date, title', [fromDate || today]).catch(() => ({ rows: [] }))).rows : [];

    // 2. Live MCJ events (cached 2h)
    let mcjEvents = [];
    let mcjLive = false;
    try {
      const cached = await cachedExternal(database, 'mcj:agenda:list', 'MCJ', TTL_MS, () =>
        tracked(database, 'MCJ', '/listado-eventos', fetchMcjEvents));
      mcjEvents = cached.data ?? [];
      mcjLive = !cached.stale;
    } catch {
      mcjEvents = [];
    }

    // 3. Live Ticketmaster events (only if TICKETMASTER_API_KEY configured)
    const tmKey = process.env.TICKETMASTER_API_KEY?.trim();
    let tmEvents = [];
    let tmStatus = tmKey ? 'configured' : 'missing_key';
    if (tmKey) {
      try {
        const cachedTm = await cachedExternal(database, 'ticketmaster:cr', 'Ticketmaster', TTL_MS, () =>
          tracked(database, 'Ticketmaster', '/discovery/v2/events.json', () => fetchTicketmasterEvents(tmKey)));
        tmEvents = cachedTm.data ?? [];
        tmStatus = 'active';
      } catch {
        tmStatus = 'error';
      }
    }

    const configuredFeeds = [
      ['chepetown', process.env.CHEPETOWN_EVENTS_API?.trim(), 'ChepeTown'],
      ['chepetownTribe', process.env.CHEPETOWN_TRIBE_API?.trim(), 'ChepeTown Tribe'],
      ['culturaCr', process.env.CULTURACR_EVENTS_API?.trim(), 'CulturaCR'],
    ];
    const feedEvents = [];
    const feedStatuses = {};
    await Promise.all(configuredFeeds.map(async ([key, endpoint, name]) => {
      if (!endpoint) { feedStatuses[key] = { status: 'not_configured' }; return; }
      try {
        const cachedFeed = await cachedExternal(database, `events:${key}:v1`, name, TTL_MS,
          () => tracked(database, name, '/configured-events', () => fetchConfiguredEvents(endpoint, name)));
        feedEvents.push(...(cachedFeed.data ?? []));
        feedStatuses[key] = { status: cachedFeed.stale ? 'cached' : 'active', count: cachedFeed.data?.length ?? 0 };
      } catch {
        feedStatuses[key] = { status: 'error' };
      }
    }));

    // Merge deduplicating by normalized title + start_date
    const combined = [];
    const seenKeys = new Set();
    for (const item of [...dbRows, ...mcjEvents, ...tmEvents, ...feedEvents]) {
      const startStr = String(item.start_date).slice(0, 10);
      const endStr = String(item.end_date || item.start_date).slice(0, 10);
      const key = `${item.title.toLowerCase().trim()}::${startStr}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      combined.push({ ...item, start_date: startStr, end_date: endStr });
    }

    const q = (search || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
    const filtered = combined.filter((ev) => {
      if (fromDate && ev.end_date < fromDate) return false;
      if (toDate && ev.start_date > toDate) return false;
      if (!fromDate && ev.end_date < today) return false;
      if (province && ev.province_slug !== province) return false;
      if (canton && Number(canton) !== ev.canton_code) return false;
      if (category && ev.category !== category) return false;
      if (freeOnly && ev.is_free !== true) return false;
      if (familyOnly && ev.family_friendly !== true) return false;
      if (q) {
        const hay = `${ev.title} ${ev.venue} ${ev.description} ${ev.source_name}`.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => a.start_date.localeCompare(b.start_date));

    return {
      events: filtered,
      sources: {
        mcj: { status: mcjLive ? 'active' : mcjEvents.length ? 'cached' : 'fallback_db' },
        ticketmaster: { status: tmStatus },
        ...feedStatuses,
        allevents: { status: 'not_viable_commercial_only', note: 'Requiere aprobación comercial y plan de pago (~$500/mes); se prioriza MCJ, Ticketmaster y catálogo local.' },
      },
    };
  }

  return { listEvents };
}

module.exports = { parseMcjHtml, parseConfiguredEvents, fetchConfiguredEvents, fetchMcjEvents, fetchTicketmasterEvents, createEventsService };
