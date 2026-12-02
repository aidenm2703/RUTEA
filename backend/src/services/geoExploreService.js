const { tracked } = require('./integrationLogs');
const { cachedExternal } = require('./externalCache');

const TTL_MS = 12 * 60 * 60 * 1000;

async function fetchOpenTripMap(lat, lon, radiusMeters = 15000, kinds = 'cultural,historic,natural,museums,interesting_places') {
  const apiKey = process.env.OPENTRIPMAP_API_KEY?.trim();
  if (!apiKey) return { configured: false, places: [] };
  const base = process.env.OPENTRIPMAP_API_URL || 'https://api.opentripmap.com/0.1/en/places';
  const url = new URL(`${base}/radius`);
  url.search = new URLSearchParams({
    radius: String(radiusMeters),
    lon: String(lon),
    lat: String(lat),
    kinds,
    rate: '2',
    format: 'json',
    limit: '12',
    apikey: apiKey,
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Object.assign(new Error('OpenTripMap no disponible'), { upstreamStatus: response.status });
  const items = await response.json();
  return {
    configured: true,
    places: (Array.isArray(items) ? items : []).filter((p) => p.name).map((p) => ({
      source: 'OpenTripMap',
      xid: p.xid,
      name: p.name,
      kinds: p.kinds ? p.kinds.split(',').slice(0, 4) : [],
      distanceMeters: Math.round(p.dist ?? 0),
      latitude: p.point?.lat ?? null,
      longitude: p.point?.lon ?? null,
      url: `https://opentripmap.com/en/card/${p.xid}`,
    })),
  };
}

async function fetchWikidataCulture(term = '') {
  const endpoint = process.env.WIKIDATA_API_URL || 'https://query.wikidata.org/sparql';
  const cleanFilter = term.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ\s]/g, '').trim().slice(0, 40);
  const filterClause = cleanFilter
    ? `?item rdfs:label ?itemLabel . FILTER(LANG(?itemLabel) = "es" && CONTAINS(LCASE(?itemLabel), LCASE("${cleanFilter}")))`
    : 'SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en" . }';
  const sparql = `
    SELECT ?item ?itemLabel ?desc ?coord WHERE {
      ?item wdt:P17 wd:Q800 .
      VALUES ?type { wd:Q33506 wd:Q46169 wd:Q570116 wd:Q23397 wd:Q11707 }
      ?item wdt:P31 ?type .
      OPTIONAL { ?item wdt:P625 ?coord . }
      ${filterClause}
      OPTIONAL { ?item schema:description ?desc . FILTER(LANG(?desc) = "es") }
    } LIMIT 12
  `;
  const url = `${endpoint}?format=json&query=${encodeURIComponent(sparql)}`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(9000),
    headers: { 'User-Agent': 'RUTEA-CostaRica/1.0 (https://rutea.cr)' },
  });
  if (!response.ok) throw Object.assign(new Error('Wikidata no disponible'), { upstreamStatus: response.status });
  const data = await response.json();
  return (data.results?.bindings ?? []).map((row) => ({
    source: 'Wikidata',
    id: row.item?.value?.split('/').pop(),
    label: row.itemLabel?.value,
    description: row.desc?.value || 'Patrimonio o sitio cultural registrado en Wikidata.',
    url: row.item?.value,
  })).filter((r) => r.label && !/^Q\d+$/.test(r.label));
}

async function fetchOverpassAccessible(lat, lon, radiusMeters = 5000) {
  const configured = process.env.OVERPASS_API_URL?.trim();
  const mirrors = [...new Set([
    configured,
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ].filter(Boolean))];
  const query = `[out:json][timeout:6];(node(around:${Math.min(radiusMeters, 8000)},${lat},${lon})["wheelchair"~"yes|limited"];node(around:${Math.min(radiusMeters, 8000)},${lat},${lon})["tourism"~"museum|attraction|viewpoint"];);out 10;`;
  let lastError = null;
  for (const endpoint of mirrors) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'RUTEA-CostaRica/1.0',
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!response.ok) {
        lastError = Object.assign(new Error('Overpass no disponible'), { upstreamStatus: response.status });
        continue;
      }
      const data = await response.json();
      return (data.elements ?? []).filter((e) => e.tags?.name).map((e) => ({
        source: 'OpenStreetMap / Overpass',
        osmId: e.id,
        name: e.tags.name,
        wheelchair: e.tags.wheelchair || null,
        tourism: e.tags.tourism || null,
        latitude: e.lat,
        longitude: e.lon,
        url: `https://www.openstreetmap.org/node/${e.id}`,
      }));
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error('Overpass no disponible');
}

async function fetchFlickrPhotos(query) {
  const apiKey = process.env.FLICKR_API_KEY?.trim();
  if (!apiKey) return { configured: false, photos: [] };
  const base = process.env.FLICKR_API_URL || 'https://api.flickr.com/services/rest';
  const url = new URL(base);
  url.search = new URLSearchParams({
    method: 'flickr.photos.search',
    api_key: apiKey,
    text: `${query} Costa Rica`,
    license: '1,2,3,4,5,6,9,10', // Creative Commons licenses only
    content_type: '1',
    sort: 'relevance',
    per_page: '6',
    format: 'json',
    nojsoncallback: '1',
    extras: 'owner_name,license,url_m',
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Object.assign(new Error('Flickr no disponible'), { upstreamStatus: response.status });
  const data = await response.json();
  if (data.stat !== 'ok') throw new Error(data.message || 'Flickr error');
  return {
    configured: true,
    photos: (data.photos?.photo ?? []).filter((p) => p.url_m).map((p) => ({
      source: 'Flickr',
      id: p.id,
      title: p.title,
      author: p.ownername,
      url: p.url_m,
      sourcePage: `https://www.flickr.com/photos/${p.owner}/${p.id}`,
    })),
  };
}

async function geocodeMapTiler(query) {
  const apiKey = process.env.MAPTILER_API_KEY?.trim();
  if (!apiKey) return { configured: false, features: [] };
  const base = process.env.MAPTILER_API_URL || 'https://api.maptiler.com';
  const url = `${base}/geocoding/${encodeURIComponent(query)}.json?country=cr&language=es&limit=5&key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Object.assign(new Error('MapTiler no disponible'), { upstreamStatus: response.status });
  const data = await response.json();
  return {
    configured: true,
    features: (data.features ?? []).map((f) => ({
      id: f.id,
      name: f.place_name_es || f.place_name || f.text,
      longitude: f.center?.[0],
      latitude: f.center?.[1],
    })),
  };
}

function createGeoExploreService(database) {
  async function discoverNearby({ lat = 9.9333, lon = -84.0833, query = '' } = {}) {
    const keyTag = `${Number(lat).toFixed(2)}:${Number(lon).toFixed(2)}:${query.toLowerCase().slice(0, 30)}`;
    const [otm, wikidata, overpass, flickr] = await Promise.all([
      cachedExternal(database, `otm:${keyTag}`, 'OpenTripMap', TTL_MS, () =>
        tracked(database, 'OpenTripMap', '/0.1/en/places/radius', () => fetchOpenTripMap(lat, lon)))
        .catch(() => ({ data: { configured: Boolean(process.env.OPENTRIPMAP_API_KEY), places: [] }, stale: true })),
      cachedExternal(database, `wikidata:${query.toLowerCase().slice(0, 30) || 'cr'}`, 'Wikidata', TTL_MS, () =>
        tracked(database, 'Wikidata', '/sparql', () => fetchWikidataCulture(query)))
        .catch(() => ({ data: [], stale: true })),
      cachedExternal(database, `overpass:${Number(lat).toFixed(2)}:${Number(lon).toFixed(2)}`, 'Overpass', TTL_MS, () =>
        tracked(database, 'Overpass', '/api/interpreter', () => fetchOverpassAccessible(lat, lon)))
        .catch(() => ({ data: [], stale: true })),
      query
        ? cachedExternal(database, `flickr:${query.toLowerCase().slice(0, 30)}`, 'Flickr', TTL_MS, () =>
          tracked(database, 'Flickr', 'flickr.photos.search', () => fetchFlickrPhotos(query)))
          .catch(() => ({ data: { configured: Boolean(process.env.FLICKR_API_KEY), photos: [] } }))
        : Promise.resolve({ data: { configured: Boolean(process.env.FLICKR_API_KEY), photos: [] } }),
    ]);

    return {
      opentripmap: otm.data ?? { configured: false, places: [] },
      wikidata: wikidata.data ?? [],
      overpass: overpass.data ?? [],
      flickr: flickr.data ?? { configured: false, photos: [] },
    };
  }

  async function geocode(query) {
    return cachedExternal(database, `maptiler:geo:${query.toLowerCase()}`, 'MapTiler', TTL_MS, () =>
      tracked(database, 'MapTiler', '/geocoding', () => geocodeMapTiler(query)));
  }

  return { discoverNearby, geocode };
}

module.exports = {
  fetchOpenTripMap,
  fetchWikidataCulture,
  fetchOverpassAccessible,
  fetchFlickrPhotos,
  geocodeMapTiler,
  createGeoExploreService,
};
