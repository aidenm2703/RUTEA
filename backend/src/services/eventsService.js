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

async function fetchMcjEvents() {
  const configured = process.env.MCJ_DATA_URL?.trim();
  const baseUrl = configured?.includes('listado-eventos') ? configured : MCJ_LIST_URL;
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

    // Merge deduplicating by normalized title + start_date
    const combined = [];
    const seenKeys = new Set();
    for (const item of [...dbRows, ...mcjEvents, ...tmEvents]) {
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
        allevents: { status: 'not_viable_commercial_only', note: 'Requiere aprobación comercial y plan de pago (~$500/mes); se prioriza MCJ, Ticketmaster y catálogo local.' },
      },
    };
  }

  return { listEvents };
}

module.exports = { parseMcjHtml, fetchMcjEvents, fetchTicketmasterEvents, createEventsService };
