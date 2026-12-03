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

  function hashSlug(slug = '') {
    let h = 0;
    for (let i = 0; i < slug.length; i++) h = ((h << 5) - h + slug.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  async function searchCommonsPhotos(searchQuery, limit = 10) {
    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'search',
      gsrnamespace: '6',
      gsrsearch: `filetype:bitmap ${searchQuery} "Costa Rica" -map -mapa -escudo -logo -flag -coat -locator -chart -party -partido -delegation -marcha -protest -election -politician -futbol -soccer`,
      gsrlimit: String(limit),
      prop: 'imageinfo',
      iiprop: 'url|extmetadata|mime|size',
      iiurlwidth: '720',
    });
    const response = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'RUTEA-CostaRica/1.0 (https://rutea.cr)' },
    });
    if (!response.ok) return [];
    const data = await response.json();
    const pages = Object.values(data.query?.pages ?? {});
    const badTitle = /(map|mapa|escudo|bandera|flag|logo|coat_of_arms|locator|diagram|stamp|sello|icon|plan|route|carta|chart|party|partido|delegation|diputad|president|marcha|protest|eleccion|election|politic|futbol|soccer|argentina|cordoba|colombia|mexico)/i;
    return pages
      .map((p) => {
        const info = p.imageinfo?.[0];
        if (!info || !/^image\/(jpeg|webp|png)$/i.test(info.mime || '')) return null;
        if (badTitle.test(p.title || '')) return null;
        if (info.width && info.height && (info.width < 400 || info.height > info.width * 1.4)) return null;
        const thumbUrl = info.thumburl || info.url;
        if (!thumbUrl || !thumbUrl.startsWith('https://')) return null;
        const rawArtist = info.extmetadata?.Artist?.value || '';
        const artist = rawArtist.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Wikimedia Commons';
        const license = info.extmetadata?.LicenseShortName?.value || 'Creative Commons';
        return {
          url: thumbUrl,
          title: (p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' '),
          author: artist,
          license,
          source: 'Wikimedia Commons',
          sourceUrl: info.descriptionurl || 'https://commons.wikimedia.org/',
        };
      })
      .filter(Boolean);
  }

  async function resolvePlacePhoto({ slug = '', name = '', province = '', canton = '', category = '' } = {}) {
    const cleanSlug = String(slug || name).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 90) || 'cr';
    const PHOTO_TTL_MS = 7 * 24 * 60 * 60 * 1000;
    const cached = await cachedExternal(database, `place-photo:v2:${cleanSlug}`, 'Wikimedia Commons', PHOTO_TTL_MS, async () => {
      const cleanName = String(name || '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
      const lettersOnly = cleanName.replace(/[^\p{L}]/gu, '');
      const cleanCanton = String(canton || '').trim();
      const cleanProvince = String(province || '').trim();
      const categoryHints = {
        nature: 'parque',
        culture: 'iglesia',
        restaurant: 'cafe',
        lodging: 'volcan',
      };
      const catHint = categoryHints[category] || '';

      // 1. Optional Flickr CC if key is configured and place has a descriptive name
      if (process.env.FLICKR_API_KEY?.trim() && lettersOnly.length >= 5) {
        try {
          const flickr = await tracked(database, 'Flickr', 'flickr.photos.search', () =>
            fetchFlickrPhotos([cleanName, cleanProvince].filter(Boolean).join(' ')));
          if (flickr?.photos?.length) {
            const pick = flickr.photos[0];
            return {
              photo: {
                url: pick.url,
                title: pick.title || cleanName,
                author: pick.author || 'Flickr',
                license: 'Creative Commons',
                source: 'Flickr',
                sourceUrl: pick.sourcePage || 'https://www.flickr.com/',
                scope: 'place',
              },
            };
          }
        } catch {
          // Continue to Wikimedia Commons
        }
      }

      // 2. Wikimedia Commons exact place name search (only if name has meaningful words)
      if (lettersOnly.length >= 5) {
        const specific = await tracked(database, 'Wikimedia Commons', '/w/api.php:place', () =>
          searchCommonsPhotos(`"${cleanName}" ${cleanProvince || ''}`, 6)).catch(() => []);
        if (specific.length) {
          return { photo: { ...specific[0], scope: 'place' } };
        }
      }

      // 3. Wikimedia Commons canton + province real photography (deterministic variety per slug)
      if (cleanCanton) {
        const byCanton = await cachedExternal(
          database,
          `commons-area:v2:${cleanCanton.toLowerCase()}:${cleanProvince.toLowerCase()}`,
          'Wikimedia Commons',
          PHOTO_TTL_MS,
          () => tracked(database, 'Wikimedia Commons', '/w/api.php:canton', () =>
            searchCommonsPhotos(`"${cleanCanton}" ${cleanProvince}`, 10)),
        ).then((r) => r.data ?? []).catch(() => []);
        if (byCanton.length) {
          const pick = byCanton[hashSlug(cleanSlug) % byCanton.length];
          return { photo: { ...pick, scope: 'canton' } };
        }
      }

      // 4. Wikimedia Commons province + category photography (deterministic variety per slug)
      const areaKey = `${(cleanProvince || 'costa-rica').toLowerCase()}:${category || 'all'}`;
      const byProvince = await cachedExternal(
        database,
        `commons-prov:v3:${areaKey}`,
        'Wikimedia Commons',
        PHOTO_TTL_MS,
        async () => {
          const withCat = catHint
            ? await tracked(database, 'Wikimedia Commons', '/w/api.php:province', () =>
              searchCommonsPhotos(`${catHint} "${cleanProvince || 'Costa Rica'}"`, 12))
            : [];
          if (withCat.length) return withCat;
          return tracked(database, 'Wikimedia Commons', '/w/api.php:province', () =>
            searchCommonsPhotos(`"${cleanProvince || 'Alajuela'}"`, 12));
        },
      ).then((r) => r.data ?? []).catch(() => []);
      if (byProvince.length) {
        const pick = byProvince[hashSlug(cleanSlug) % byProvince.length];
        return { photo: { ...pick, scope: 'province' } };
      }

      return { photo: null };
    });

    return cached.data ?? { photo: null };
  }

  return { discoverNearby, geocode, resolvePlacePhoto };
}

module.exports = {
  fetchOpenTripMap,
  fetchWikidataCulture,
  fetchOverpassAccessible,
  fetchFlickrPhotos,
  geocodeMapTiler,
  createGeoExploreService,
};
