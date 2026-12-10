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

  function normalizeText(value = '') {
    return String(value)
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractDistinctiveTokens(placeName) {
    const stopWords = new Set([
      'de', 'del', 'la', 'las', 'el', 'los', 'en', 'y', 'a', 'al', 'con', 'por', 'para', 'un', 'una',
      'san', 'santa', 'santo', 'costa', 'rica', 'cr', 'parque', 'nacional', 'reserva', 'biologica',
      'refugio', 'vida', 'silvestre', 'museo', 'teatro', 'centro', 'cultural', 'casa', 'cultura',
      'hotel', 'albergue', 'alojamiento', 'cabinas', 'cabina', 'hostal', 'lodge', 'resort', 'posada',
      'restaurante', 'soda', 'cafe', 'cafeteria', 'bar', 'bistro', 'cocina', 'mirador', 'playa',
      'sendero', 'catarata', 'volcan', 'rio', 'jardin', 'botanico', 'plaza', 'iglesia', 'sitio',
      'monumento', 'historico', 'turismo', 'finca', 'hacienda', 'rancho', 'villa', 'villas', 'eco',
    ]);
    const allTokens = normalizeText(placeName).split(' ').filter((t) => t.length >= 3);
    const distinctive = allTokens.filter((t) => !stopWords.has(t));
    return { allTokens, distinctive };
  }

  function matchesStrictTitle(fileTitle, placeName) {
    const titleNorm = normalizeText(fileTitle);
    const nameNorm = normalizeText(placeName);
    if (!titleNorm || !nameNorm) return false;
    // Direct full place name match in filename
    if (titleNorm.includes(nameNorm)) return true;

    // Strip leading generic Costa Rica landmark prefixes ONLY when the rest is a famous landmark core
    // (e.g. "Parque Nacional Volcán Poás" -> "volcan poas", "Monumento Nacional Guayabo" -> "guayabo")
    const stripped = nameNorm
      .replace(/^(parque nacional|monumento nacional|reserva biologica|refugio nacional de vida silvestre|sitio museo|jardin botanico)\s+/, '')
      .replace(/\s+de costa rica$/, '')
      .trim();

    if (stripped !== nameNorm && stripped.length >= 5) {
      const strippedTokens = stripped.split(' ').filter((t) => t.length >= 3);
      if (strippedTokens.length > 0 && strippedTokens.every((t) => titleNorm.includes(t))) {
        return true;
      }
    }

    return false;
  }

  async function searchCommonsExactPhotos(placeName, province = '', limit = 15) {
    const cleanName = String(placeName || '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
    const { distinctive, allTokens } = extractDistinctiveTokens(cleanName);
    if (cleanName.replace(/[^\p{L}]/gu, '').length < 5 || (distinctive.length === 0 && allTokens.length < 2)) {
      return [];
    }

    const strippedSearch = cleanName
      .replace(/^(Parque Nacional|Monumento Nacional|Reserva Biológica|Refugio Nacional de Vida Silvestre|Sitio Museo)\s+/i, '')
      .replace(/\s+de Costa Rica$/i, '')
      .trim();
    const searchPhrase = strippedSearch.length >= 5 ? strippedSearch : cleanName;

    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'search',
      gsrnamespace: '6',
      gsrsearch: `filetype:bitmap intitle:"${searchPhrase}" "Costa Rica" -map -mapa -escudo -logo -flag -coat -locator -chart -stamp -specimen -herbarium -holotype`,
      gsrlimit: String(limit),
      prop: 'imageinfo',
      iiprop: 'url|extmetadata|mime|size',
      iiurlwidth: '800',
    });
    const response = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'RUTEA-CostaRica/1.0 (https://rutea.cr)' },
    });
    if (!response.ok) return [];
    const data = await response.json();
    const pages = Object.values(data.query?.pages ?? {});
    const badTitle = /(map|mapa|escudo|bandera|flag|logo|coat_of_arms|locator|diagram|stamp|sello|icon|plan|route|carta|chart|party|partido|delegation|election|politic|specimen|herbarium|holotype|isotype|syntype|usnm|mhnt|jade|escultura|moneda|billete)/i;

    return pages
      .map((p) => {
        const info = p.imageinfo?.[0];
        if (!info || !/^image\/(jpeg|webp|png)$/i.test(info.mime || '')) return null;
        if (badTitle.test(p.title || '')) return null;
        if (info.width && info.height && info.width < 400) return null;
        const thumbUrl = info.thumburl || info.url;
        if (!thumbUrl || !thumbUrl.startsWith('https://')) return null;

        const cleanTitle = (p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ');
        const rawArtist = info.extmetadata?.Artist?.value || '';
        const artist = rawArtist.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Wikimedia Commons';
        if (/museum of natural history|smithsonian|herbarium/i.test(artist)) return null;

        // Strictly require the ACTUAL FILE TITLE to match this exact place name!
        if (!matchesStrictTitle(cleanTitle, cleanName)) return null;

        const normTitle = normalizeText(cleanTitle);
        if (province && /\b(argentina|colombia|mexico|espana|peru|ecuador|bolivia|nicaragua|panama|honduras|guatemala)\b/.test(normTitle) && !normTitle.includes('costa rica')) {
          return null;
        }

        const license = info.extmetadata?.LicenseShortName?.value || 'Creative Commons';
        return {
          url: thumbUrl,
          title: cleanTitle,
          author: artist,
          license,
          source: 'Wikimedia Commons',
          sourceUrl: info.descriptionurl || 'https://commons.wikimedia.org/',
        };
      })
      .filter(Boolean);
  }

  async function fetchGooglePlacePhotosList(googlePlaceId) {
    const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!key || !googlePlaceId || !/^[A-Za-z0-9_-]{1,255}$/.test(googlePlaceId)) return [];
    try {
      const detailRes = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`, {
        signal: AbortSignal.timeout(5000),
        headers: { 'x-goog-api-key': key, 'x-goog-fieldmask': 'photos,googleMapsUri' },
      });
      if (!detailRes.ok) return [];
      const { photos = [], googleMapsUri } = await detailRes.json();
      const candidates = photos.filter((p) => typeof p?.name === 'string').slice(0, 5);
      const resolved = await Promise.all(candidates.map(async (p) => {
        try {
          const mediaRes = await fetch(`https://places.googleapis.com/v1/${p.name}/media?maxWidthPx=800&skipHttpRedirect=true`, {
            signal: AbortSignal.timeout(4500),
            headers: { 'x-goog-api-key': key },
          });
          if (!mediaRes.ok) return null;
          const { photoUri } = await mediaRes.json();
          if (!photoUri || !photoUri.startsWith('https://')) return null;
          const author = p.authorAttributions?.[0];
          return {
            url: photoUri,
            photoUri,
            title: '',
            author: author?.displayName || 'Google Maps',
            license: 'Google Places',
            source: 'Google Places',
            sourceUrl: author?.uri || 'https://maps.google.com/',
            placeUrl: googleMapsUri || 'https://maps.google.com/',
          };
        } catch {
          return null;
        }
      }));
      return resolved.filter(Boolean);
    } catch {
      return [];
    }
  }

  async function findGooglePlaceIdForPhoto(place) {
    const { name, province, latitude, longitude } = place;
    const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!key || !name) return null;
    try {
      const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
          'x-goog-fieldmask': 'places.id,places.displayName,places.formattedAddress,places.location',
        },
        body: JSON.stringify({
          textQuery: `${name}${province ? `, ${province}` : ''}, Costa Rica`,
          languageCode: 'es', regionCode: 'CR', pageSize: 5,
          ...(latitude != null && longitude != null && {
            locationBias: { circle: { center: { latitude: Number(latitude), longitude: Number(longitude) }, radius: 500.0 } },
          }),
        }),
      });
      if (!response.ok) return null;
      const places = (await response.json()).places ?? [];
      const normalize = (value) => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const stop = new Set(['parque', 'nacional', 'reserva', 'biologica', 'refugio', 'museo', 'centro', 'de', 'del', 'la', 'el', 'costa', 'rica']);
      const wanted = normalize(name).split(' ').filter((word) => word.length > 2 && !stop.has(word));
      if (!wanted.length) return null;
      const ranked = places.map((candidate) => ({
        candidate,
        match: matchesPlacePhoto(place, { name: candidate.displayName?.text, location: candidate.location }, { maxDistanceKm: 1.5 }),
        provinceOk: !province || normalize(candidate.formattedAddress).includes(normalize(province)),
      })).filter(({ candidate, match, provinceOk }) => candidate.id && match.matches && provinceOk)
        .sort((a, b) => b.match.similarity - a.match.similarity || (a.match.distanceKm ?? 0) - (b.match.distanceKm ?? 0));
      return ranked[0]?.candidate.id ?? null;
    } catch {
      return null;
    }
  }

  const GENERIC_WIKI_NAMES = new Set([
    'biblioteca', 'mirador', 'catarata', 'cascada', 'parque', 'iglesia', 'templo',
    'restaurante', 'soda', 'cafeteria', 'cafe', 'bar', 'hotel', 'cabinas', 'hostel',
    'playa', 'museo', 'sendero', 'rio', 'lago', 'plaza', 'mercado', 'teatro', 'finca',
    'reserva', 'refugio', 'jardines', 'jardin', 'puente', 'estacion', 'centro',
  ]);

  function haversineKm(lat1, lon1, lat2, lon2) {
    if ([lat1, lon1, lat2, lon2].some((v) => v == null || !Number.isFinite(Number(v)))) return null;
    const toRad = (deg) => (Number(deg) * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2
      + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async function fetchWikipediaPhoto(placeName, { province = '', latitude = null, longitude = null } = {}) {
    const title = String(placeName ?? '').trim().slice(0, 120);
    if (!title) return null;
    const normalizedName = normalizeText(title);
    if (!normalizedName || normalizedName.length < 4 || GENERIC_WIKI_NAMES.has(normalizedName)) {
      return null;
    }
    const endpoint = `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const response = await fetch(endpoint, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json', 'User-Agent': 'RUTEA-CostaRica/1.0' },
    });
    if (!response.ok) return null;
    const page = await response.json();
    if (page.type === 'disambiguation') return null;

    // Validate relevance to Costa Rica / place coordinates to avoid generic or foreign repeats
    const summaryText = normalizeText(`${page.title || ''} ${page.description || ''} ${page.extract || ''}`);
    const pageLat = page.coordinates?.lat ?? null;
    const pageLon = page.coordinates?.lon ?? null;
    const distKm = haversineKm(latitude, longitude, pageLat, pageLon);
    const inCostaRicaCoords = pageLat != null && pageLon != null
      && pageLat >= 7.8 && pageLat <= 11.4 && pageLon >= -86.1 && pageLon <= -82.4;
    const mentionsCR = summaryText.includes('costa rica') || summaryText.includes('costarricense')
      || (province && summaryText.includes(normalizeText(province)));

    if (distKm !== null && distKm > 35) return null;
    if (!mentionsCR && !inCostaRicaCoords) return null;

    const photoUri = page.thumbnail?.source;
    if (!photoUri || new URL(photoUri).protocol !== 'https:') return null;
    return {
      url: photoUri,
      title: page.title || title,
      author: 'Wikipedia',
      license: 'Consulta la licencia de la imagen original',
      source: 'Wikipedia',
      sourceUrl: page.content_urls?.desktop?.page || endpoint,
    };
  }

  function nameMatchesTitle(placeName, title) {
    const { distinctive } = extractDistinctiveTokens(placeName);
    if (!distinctive.length) return false;
    const titleNorm = normalizeText(title);
    const hits = distinctive.filter((t) => titleNorm.includes(t)).length;
    return hits / distinctive.length >= 0.6;
  }

  // Wikipedia pages located near this place's coordinates whose title matches its name
  async function fetchWikipediaGeoPhoto(name, { latitude = null, longitude = null } = {}) {
    if (latitude == null || longitude == null || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return null;
    const url = new URL('https://es.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'geosearch',
      ggscoord: `${Number(latitude)}|${Number(longitude)}`,
      ggsradius: '5000',
      ggslimit: '20',
      prop: 'pageimages|info',
      piprop: 'thumbnail',
      pithumbsize: '800',
      inprop: 'url',
    });
    const response = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      headers: { 'User-Agent': 'RUTEA-CostaRica/1.0 (https://rutea.cr)' },
    });
    if (!response.ok) return null;
    const pages = Object.values((await response.json()).query?.pages ?? {});
    const match = pages.find((p) => p.thumbnail?.source && nameMatchesTitle(name, p.title || ''));
    if (!match) return null;
    return {
      url: match.thumbnail.source,
      title: match.title,
      author: 'Wikipedia',
      license: 'Consulta la licencia de la imagen original',
      source: 'Wikipedia',
      sourceUrl: match.fullurl || `https://es.wikipedia.org/wiki/${encodeURIComponent(match.title)}`,
    };
  }

  // Wikipedia full-text search: "nombre + provincia + Costa Rica", validated by title and location
  async function fetchWikipediaSearchPhoto(name, { province = '', latitude = null, longitude = null } = {}) {
    const { distinctive } = extractDistinctiveTokens(name);
    if (!distinctive.length) return null;
    const url = new URL('https://es.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'search',
      gsrsearch: `${name} ${province} Costa Rica`.trim(),
      gsrlimit: '6',
      prop: 'pageimages|coordinates|info',
      piprop: 'thumbnail',
      pithumbsize: '800',
      inprop: 'url',
    });
    const response = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      headers: { 'User-Agent': 'RUTEA-CostaRica/1.0 (https://rutea.cr)' },
    });
    if (!response.ok) return null;
    const pages = Object.values((await response.json()).query?.pages ?? {})
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    for (const page of pages) {
      if (!page.thumbnail?.source || !nameMatchesTitle(name, page.title || '')) continue;
      const coord = page.coordinates?.[0];
      if (coord) {
        const inCR = coord.lat >= 7.8 && coord.lat <= 11.4 && coord.lon >= -86.1 && coord.lon <= -82.4;
        if (!inCR) continue;
        const dist = haversineKm(latitude, longitude, coord.lat, coord.lon);
        if (dist !== null && dist > 35) continue;
      }
      return {
        url: page.thumbnail.source,
        title: page.title,
        author: 'Wikipedia',
        license: 'Consulta la licencia de la imagen original',
        source: 'Wikipedia',
        sourceUrl: page.fullurl || `https://es.wikipedia.org/wiki/${encodeURIComponent(page.title)}`,
      };
    }
    return null;
  }

  // Wikimedia Commons photos geotagged within a few hundred meters of this exact place
  async function searchCommonsGeoPhotos(name, { latitude = null, longitude = null } = {}, limit = 4) {
    if (latitude == null || longitude == null || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) return [];
    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'geosearch',
      ggsnamespace: '6',
      ggscoord: `${Number(latitude)}|${Number(longitude)}`,
      ggsradius: '350',
      ggslimit: '25',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata|mime|size',
      iiurlwidth: '800',
    });
    const response = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'RUTEA-CostaRica/1.0 (https://rutea.cr)' },
    });
    if (!response.ok) return [];
    const badTitle = /(map|mapa|escudo|bandera|flag|logo|coat_of_arms|locator|diagram|stamp|sello|icon|plan|chart|specimen|herbarium|svg|selfie|document|signature)/i;
    const pages = Object.values((await response.json()).query?.pages ?? {})
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    const items = pages.map((p) => {
      const info = p.imageinfo?.[0];
      if (!info || !/^image\/(jpeg|webp|png)$/i.test(info.mime || '')) return null;
      if (badTitle.test(p.title || '')) return null;
      if (info.width && info.width < 500) return null;
      const thumbUrl = info.thumburl || info.url;
      if (!thumbUrl?.startsWith('https://')) return null;
      const cleanTitle = (p.title || '').replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ');
      const artist = (info.extmetadata?.Artist?.value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Wikimedia Commons';
      return {
        url: thumbUrl,
        title: cleanTitle,
        author: artist,
        license: info.extmetadata?.LicenseShortName?.value || 'Creative Commons',
        source: 'Wikimedia Commons',
        sourceUrl: info.descriptionurl || 'https://commons.wikimedia.org/',
        nameMatch: nameMatchesTitle(name, cleanTitle),
      };
    }).filter(Boolean);
    // Prefer files whose title also names the place, then nearest geotagged ones
    return [...items.filter((i) => i.nameMatch), ...items.filter((i) => !i.nameMatch)]
      .slice(0, limit)
      .map(({ nameMatch: _nameMatch, ...rest }) => rest);
  }

  async function resolvePlacePhoto({
    id = '',
    slug = '',
    name = '',
    province = '',
    category = '',
    latitude = null,
    longitude = null,
    googlePlaceId = '',
    skipGoogle = false,
  } = {}) {
    const rawUniqueId = String(id || slug || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 120);
    if (!rawUniqueId) return { photo: null, photos: [], cached: false, diagnostics: [] };
    const PHOTO_TTL_MS = 7 * 24 * 60 * 60 * 1000;
    if (!skipGoogle) {
      const googleId = googlePlaceId || await findGooglePlaceIdForPhoto(name, province);
      if (googleId && process.env.GOOGLE_PLACES_API_KEY?.trim()) {
        const googlePhotos = await fetchGooglePlacePhotosList(googleId);
        if (googlePhotos.length) {
          const cloned = googlePhotos.map((item) => ({ ...item, placeId: rawUniqueId }));
          return { photo: cloned[0], photos: cloned, cached: false, noStore: true, diagnostics: [] };
        }
      }
    }

    // Per-place unique cache key: photo:${place.id} (never a shared generic key)
    const cached = await cachedExternal(database, `photo:${rawUniqueId}:v6`, `Place Photo ${rawUniqueId}`, PHOTO_TTL_MS, async () => {
      const collected = [];
      const seenUrls = new Set();
      const diagnostics = [];
      const addPhoto = (item) => {
        if (!item?.url || seenUrls.has(item.url)) return;
        seenUrls.add(item.url);
        collected.push({ ...item, placeId: rawUniqueId, category: category || undefined });
      };
      const attempt = async (sourceLabel, query, fn) => {
        try {
          const result = await fn();
          const list = Array.isArray(result) ? result : (result ? [result] : []);
          list.forEach(addPhoto);
          diagnostics.push({ source: sourceLabel, query, photos: list.length, error: null });
        } catch (error) {
          diagnostics.push({ source: sourceLabel, query, photos: 0, error: error?.message || 'error' });
        }
      };

      if (name) {
        await attempt('Wikipedia (título exacto)', name, () =>
          tracked(database, 'Wikipedia', '/api/rest_v1/page/summary', () =>
            fetchWikipediaPhoto(name, { province, latitude, longitude })));
      }
      if (!collected.length && name) {
        await attempt('Wikipedia (coordenadas)', `${latitude},${longitude}`, () =>
          tracked(database, 'Wikipedia', '/w/api.php:geosearch', () =>
            fetchWikipediaGeoPhoto(name, { latitude, longitude })));
      }
      if (!collected.length && name) {
        await attempt('Wikipedia (búsqueda)', `${name} ${province} Costa Rica`, () =>
          tracked(database, 'Wikipedia', '/w/api.php:search', () =>
            fetchWikipediaSearchPhoto(name, { province, latitude, longitude })));
      }
      if (collected.length < 6 && name) {
        await attempt('Wikimedia Commons (nombre)', `${name} Costa Rica`, () =>
          tracked(database, 'Wikimedia Commons', '/w/api.php:exact-place', () =>
            searchCommonsExactPhotos(name, province, 12)));
      }
      if (!collected.length) {
        await attempt('Wikimedia Commons (geolocalizada)', `${latitude},${longitude} r=350m`, () =>
          tracked(database, 'Wikimedia Commons', '/w/api.php:geosearch', () =>
            searchCommonsGeoPhotos(name, { latitude, longitude }, 4)));
      }

      if (collected.length < 6 && process.env.UNSPLASH_ACCESS_KEY?.trim() && name) {
        const unsplash = await tracked(database, 'Unsplash', '/search/photos', async () => {
          const params = new URLSearchParams({ query: `${name} ${province} Costa Rica`, per_page: '6', content_filter: 'high' });
          const base = (process.env.UNSPLASH_API_URL || 'https://api.unsplash.com').replace(/\/$/, '');
          const response = await fetch(`${base}/search/photos?${params}`, { signal: AbortSignal.timeout(7000), headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY.trim()}`, Accept: 'application/json' } });
          if (!response.ok) throw Object.assign(new Error('Unsplash no disponible'), { upstreamStatus: response.status });
          const payload = await response.json();
          return (payload.results || []).map((photo) => ({
            id: photo.id,
            url: photo.urls?.regular,
            title: photo.alt_description || name,
            author: photo.user?.name || 'Fotógrafo de Unsplash',
            authorUrl: photo.user?.links?.html || 'https://unsplash.com/',
            license: 'Unsplash License', source: 'Unsplash', sourceUrl: photo.links?.html || 'https://unsplash.com/',
          }));
        }).catch(() => []);
        unsplash.forEach(addPhoto);
      }

      if (collected.length < 6 && process.env.PEXELS_API_KEY?.trim() && name) {
        const pexels = await tracked(database, 'Pexels', '/v1/search', async () => {
          const params = new URLSearchParams({ query: `${name} ${province} Costa Rica`, per_page: '6', locale: 'es-ES' });
          const base = (process.env.PEXELS_API_URL || 'https://api.pexels.com').replace(/\/$/, '');
          const response = await fetch(`${base}/v1/search?${params}`, { signal: AbortSignal.timeout(7000), headers: { Authorization: process.env.PEXELS_API_KEY.trim(), Accept: 'application/json' } });
          if (!response.ok) throw Object.assign(new Error('Pexels no disponible'), { upstreamStatus: response.status });
          const payload = await response.json();
          return (payload.photos || []).map((photo) => ({ url: photo.src?.large, title: photo.alt || name, author: photo.photographer || 'Fotógrafo de Pexels', authorUrl: photo.photographer_url || 'https://www.pexels.com/', license: 'Pexels License', source: 'Pexels', sourceUrl: photo.url || 'https://www.pexels.com/' }));
        }).catch(() => []);
        pexels.forEach(addPhoto);
      }

      // 4. Flickr Creative Commons STRICT exact-place photos (if FLICKR_API_KEY is configured)
      if (collected.length < 6 && process.env.FLICKR_API_KEY?.trim() && name) {
        try {
          const flickr = await tracked(database, 'Flickr', 'flickr.photos.search', () =>
            fetchFlickrPhotos(`"${name}"`));
          (flickr?.photos ?? [])
            .filter((p) => matchesStrictTitle(p.title || '', name))
            .forEach((p) => addPhoto({
              url: p.url,
              title: p.title || name,
              author: p.author || 'Flickr',
              license: 'Creative Commons',
              source: 'Flickr',
              sourceUrl: p.sourcePage || 'https://www.flickr.com/',
            }));
        } catch {
          // Ignore optional Flickr failure
        }
      }

      const photos = collected.slice(0, 6);
      return { photo: photos[0] ?? null, photos, diagnostics };
    }, { ttlForData: (data) => data?.photos?.length ? PHOTO_TTL_MS : 15 * 60 * 1000 });

    const data = cached.data ?? { photo: null, photos: [] };
    return {
      photo: data.photo ?? data.photos?.[0] ?? null,
      photos: data.photos ?? [],
      diagnostics: data.diagnostics ?? [],
    };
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
