const { cachedExternal } = require('./externalCache');
const { tracked } = require('./integrationLogs');

const TTL_DAY = 24 * 60 * 60 * 1000;
const CR = { south: 8, west: -86, north: 11.3, east: -82.5 };

async function getJson(url, headers = {}) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json', ...headers } });
  if (!response.ok) throw Object.assign(new Error(`Upstream ${response.status}`), { upstreamStatus: response.status });
  return response.json();
}

function createExploreDataService(database) {
  async function holidays(year, from, to) {
    const y = Number(year);
    const cached = await cachedExternal(database, `nager:CR:${y}`, 'Nager.Date', 30 * TTL_DAY, () => tracked(database, 'Nager.Date', `/api/v3/PublicHolidays/${y}/CR`, async () => {
      const base = (process.env.NAGER_DATE_API_URL || 'https://date.nager.at/api/v3').replace(/\/$/, '');
      const rows = await getJson(`${base}/PublicHolidays/${y}/CR`);
      return { status: 'active', holidays: rows.map((h) => ({ date: h.date, name: h.localName || h.name, type: h.types || [] })) };
    }));
    const filtered = (cached.data.holidays || []).filter((holiday) => (!from || holiday.date >= from) && (!to || holiday.date <= to));
    return { ...cached.data, holidays: filtered, status: cached.cached ? 'cached' : cached.data.status, cached: cached.cached };
  }

  async function naturalEvents(days = 30) {
    const count = Math.min(365, Math.max(1, Number(days) || 30));
    const cached = await cachedExternal(database, `eonet:CR:${count}`, 'NASA EONET', 30 * 60 * 1000, () => tracked(database, 'NASA EONET', '/api/v3/events', async () => {
      const base = (process.env.NASA_EONET_API_URL || 'https://eonet.gsfc.nasa.gov/api/v3').replace(/\/$/, '');
      const data = await getJson(`${base}/events?status=open&days=${count}`);
      const events = (data.events || []).map((event) => {
        const geometry = event.geometry?.at(-1);
        const coordinates = geometry?.coordinates;
        const pairs = [];
        const collectPairs = (value) => {
          if (!Array.isArray(value)) return;
          if (value.length >= 2 && value.every((number) => typeof number === 'number')) pairs.push(value);
          else value.forEach(collectPairs);
        };
        collectPairs(coordinates);
        const regionPairs = pairs.filter(([lng, lat]) => lat >= CR.south && lat <= CR.north && lng >= CR.west && lng <= CR.east);
        const point = regionPairs.length
          ? { lat: regionPairs.reduce((sum, pair) => sum + pair[1], 0) / regionPairs.length, lng: regionPairs.reduce((sum, pair) => sum + pair[0], 0) / regionPairs.length }
          : null;
        if (point && (point.lat < CR.south || point.lat > CR.north || point.lng < CR.west || point.lng > CR.east)) return null;
        if (!point) return null;
        return { id: event.id, title: event.title, category: event.categories?.[0]?.title || 'Natural event', date: geometry.date, coordinates: point, source: 'NASA EONET', url: event.sources?.[0]?.url || event.link };
      }).filter(Boolean);
      return { status: 'active', informationalOnly: true, events };
    }));
    return { ...cached.data, status: cached.cached ? 'cached' : cached.data.status, cached: cached.cached };
  }

  async function destinationGuide(query) {
    const q = String(query).trim().slice(0, 120);
    const cacheKey = `destination-guide:${q.toLowerCase()}`;
    const cached = await cachedExternal(database, cacheKey, 'Wikimedia', 7 * TTL_DAY, async () => {
      const candidates = [
        { base: process.env.WIKIVOYAGE_API_URL || 'https://es.wikivoyage.org/api/rest_v1', source: 'Wikivoyage', host: 'https://es.wikivoyage.org/wiki/' },
        { base: process.env.WIKIPEDIA_API_URL || 'https://es.wikipedia.org/api/rest_v1', source: 'Wikipedia', host: 'https://es.wikipedia.org/wiki/' },
      ];
      for (const source of candidates) {
        try {
          const endpoint = `${source.base.replace(/\/$/, '')}/page/summary/${encodeURIComponent(q.replaceAll(' ', '_'))}`;
          const payload = await tracked(database, source.source, '/api/rest_v1/page/summary', () => getJson(endpoint, { 'User-Agent': process.env.WIKIMEDIA_USER_AGENT?.trim() || 'RUTEA/1.0 (contacto RUTEA)' }));
          if (payload?.extract) return { status: 'active', title: payload.title || q, extract: payload.extract.slice(0, 5000), source: source.source, attribution: 'CC BY-SA', url: payload.content_urls?.desktop?.page || `${source.host}${encodeURIComponent((payload.title || q).replaceAll(' ', '_'))}` };
        } catch { /* Try the next Wikimedia project. */ }
      }
      return { status: 'empty', title: '', extract: '', source: null, url: null };
    });
    return { ...cached.data, status: cached.cached ? 'cached' : cached.data.status, cached: cached.cached };
  }

  const serviceTags = {
    fuel: ['amenity=fuel'], pharmacy: ['amenity=pharmacy'], hospital: ['amenity=hospital', 'amenity=clinic'],
    atm: ['amenity=atm', 'amenity=bank'], bus_stop: ['highway=bus_stop', 'public_transport=platform'],
    drinking_water: ['amenity=drinking_water'], toilets: ['amenity=toilets'], supermarket: ['shop=supermarket'], police: ['amenity=police'],
  };
  async function nearbyServices({ lat, lng, radius = 1000, types = [] }) {
    const r = Math.min(5000, Math.max(100, Number(radius) || 1000));
    const selected = [...new Set(types)].filter((type) => serviceTags[type]);
    if (!selected.length) return { status: 'empty', services: [], attribution: '© OpenStreetMap contributors' };
    const cell = `${Number(lat).toFixed(2)}:${Number(lng).toFixed(2)}:${Math.round(r / 100) * 100}:${selected.sort().join(',')}`;
    const cached = await cachedExternal(database, `overpass-nearby:${cell}`, 'Overpass', 30 * 60 * 1000, () => tracked(database, 'Overpass', '/api/interpreter', async () => {
      const clauses = selected.flatMap((type) => serviceTags[type].map((tag) => {
        const [key, value] = tag.split('=');
        return `node(around:${r},${Number(lat)},${Number(lng)})[${key}=${JSON.stringify(value)}];way(around:${r},${Number(lat)},${Number(lng)})[${key}=${JSON.stringify(value)}];`;
      })).join('\n');
      const response = await fetch(process.env.OVERPASS_API_URL || 'https://overpass-api.de/api/interpreter', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams({ data: `[out:json][timeout:8];(${clauses});out center 60;` }) });
      if (!response.ok) throw Object.assign(new Error(`Overpass ${response.status}`), { upstreamStatus: response.status });
      const payload = await response.json();
      const services = (payload.elements || []).slice(0, 60).map((el) => ({ id: `${el.type}/${el.id}`, name: el.tags?.name || el.tags?.brand || 'Servicio', type: selected.find((t) => serviceTags[t].some((tag) => { const [k, v] = tag.split('='); return el.tags?.[k] === v; })) || 'service', lat: el.lat ?? el.center?.lat, lng: el.lon ?? el.center?.lon, tags: el.tags || {} }));
      return { status: 'active', services, attribution: '© OpenStreetMap contributors' };
    }));
    return { ...cached.data, status: cached.cached ? 'cached' : cached.data.status, cached: cached.cached };
  }

  function sun({ lat, lng, date }) {
    const parsed = new Date(`${date}T12:00:00-06:00`);
    if (!Number.isFinite(parsed.getTime())) return { status: 'error', error: 'Fecha inválida' };
    const day = Math.floor((parsed - new Date('2000-01-01T12:00:00Z')) / 86400000);
    const lw = -Number(lng) * Math.PI / 180;
    const phi = Number(lat) * Math.PI / 180;
    const n = Math.round(day - 0.0009 - lw / (2 * Math.PI));
    const j = n + 0.0009 + lw / (2 * Math.PI);
    const M = (357.5291 + 0.98560028 * j) * Math.PI / 180;
    const C = (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) * Math.PI / 180;
    const lambda = M + C + Math.PI + 102.9372 * Math.PI / 180;
    const transit = 2451545 + j + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * lambda);
    const decl = Math.asin(Math.sin(lambda) * Math.sin(23.4397 * Math.PI / 180));
    const cosH = (Math.sin(-0.833 * Math.PI / 180) - Math.sin(phi) * Math.sin(decl)) / (Math.cos(phi) * Math.cos(decl));
    const set = transit + Math.acos(Math.max(-1, Math.min(1, cosH))) / (2 * Math.PI);
    const rise = transit - Math.acos(Math.max(-1, Math.min(1, cosH))) / (2 * Math.PI);
    const toLocal = (jd) => new Date((jd - 2440587.5) * 86400000 - 6 * 3600000).toISOString().slice(11, 16);
    const phase = ((parsed.getTime() / 86400000 + 4.867) % 1 + 1) % 1;
    return { status: 'active', timezone: 'America/Costa_Rica', sunrise: toLocal(rise), sunset: toLocal(set), goldenHour: toLocal(set - 0.04), moon: { phase, fraction: (1 - Math.cos(2 * Math.PI * phase)) / 2 } };
  }

  async function conservationStatus(taxon) {
    const token = process.env.IUCN_API_TOKEN?.trim();
    if (!token) return { status: 'not_configured', source: 'IUCN Red List', citation: 'IUCN Red List of Threatened Species' };
    const name = String(taxon).trim().slice(0, 120);
    const parts = name.split(/\s+/);
    if (parts.length < 2) return { status: 'empty', assessments: [] };
    const key = `iucn:v4:${name.toLowerCase()}`;
    const cached = await cachedExternal(database, key, 'IUCN Red List', 7 * TTL_DAY, () => tracked(database, 'IUCN Red List', '/api/v4/taxa/scientific_name', async () => {
      const url = `https://api.iucnredlist.org/api/v4/taxa/scientific_name?genus_name=${encodeURIComponent(parts[0])}&species_name=${encodeURIComponent(parts[1])}`;
      const data = await getJson(url, { Authorization: `Bearer ${token}` });
      return { status: 'active', assessments: data.assessments || data.taxa || [], source: 'IUCN Red List', url: `https://www.iucnredlist.org/search?query=${encodeURIComponent(name)}` };
    }));
    return { ...cached.data, status: cached.cached ? 'cached' : cached.data.status, cached: cached.cached };
  }

  async function protectedAreas({ lat, lng, query = '' }) {
    const token = process.env.PROTECTED_PLANET_API_KEY?.trim();
    if (!token) return { status: 'not_configured', areas: [], attribution: 'Protected Planet (UNEP-WCMC)' };
    const params = new URLSearchParams({ country: 'CRI', per_page: '50', page: '1', with_geometry: 'true' });
    const key = `protected-planet:v4:CRI:${query.toLowerCase()}:${lat ?? ''}:${lng ?? ''}`;
    const cached = await cachedExternal(database, key, 'Protected Planet', 7 * TTL_DAY, () => tracked(database, 'Protected Planet', '/v4/protected_areas/search', async () => {
      const data = await getJson(`https://api.protectedplanet.net/v4/protected_areas/search?${params}`, { Authorization: `Bearer ${token}` });
      const rows = data.protected_areas || data.protected_area_parcels || [];
      const areas = rows.filter((area) => !query || `${area.name || ''} ${area.name_english || ''}`.toLowerCase().includes(query.toLowerCase())).map((area) => ({ id: area.site_id, name: area.name || area.name_english, designation: area.designation, iucnCategory: area.iucn_category, year: area.status_year, areaKm2: area.gis_area, geometry: area.geojson || null, attribution: 'Protected Planet (UNEP-WCMC)' }));
      return { status: 'active', areas, attribution: 'Protected Planet (UNEP-WCMC)' };
    }));
    return { ...cached.data, status: cached.cached ? 'cached' : cached.data.status, cached: cached.cached };
  }

  async function birdSounds(species, country = 'Costa Rica') {
    const keyToken = process.env.XENO_CANTO_API_KEY?.trim();
    if (!keyToken) return { status: 'not_configured', recordings: [], source: 'Xeno-canto' };
    const q = `sp:"${String(species).slice(0, 100)}" cnt:"${country === 'Costa Rica' ? country : 'Costa Rica'}"`;
    const cacheKey = `xeno-canto:v3:${q.toLowerCase()}`;
    const cached = await cachedExternal(database, cacheKey, 'Xeno-canto', 7 * TTL_DAY, () => tracked(database, 'Xeno-canto', '/api/3/recordings', async () => {
      const data = await getJson(`https://xeno-canto.org/api/3/recordings?query=${encodeURIComponent(q)}&key=${encodeURIComponent(keyToken)}`, { 'User-Agent': 'RUTEA/1.0' });
      const recordings = (data.recordings || []).slice(0, 3).map((rec) => ({ id: rec.id, audioUrl: rec.file?.startsWith('http') ? rec.file : `https:${rec.file}`, author: rec.rec, license: rec.lic, type: rec.type, quality: rec.q, sourceUrl: rec.url || `https://xeno-canto.org/${rec.id}` }));
      return { status: recordings.length ? 'active' : 'empty', recordings, source: 'Xeno-canto' };
    }));
    return { ...cached.data, status: cached.cached ? 'cached' : cached.data.status, cached: cached.cached };
  }

  return { holidays, naturalEvents, destinationGuide, nearbyServices, sun, conservationStatus, protectedAreas, birdSounds };
}

module.exports = { createExploreDataService };
