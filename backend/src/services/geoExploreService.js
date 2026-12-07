const { tracked } = require('./integrationLogs');
const { cachedExternal } = require('./externalCache');
const { matchesPlacePhoto, isVerifiableSource } = require('./photoIntegrity');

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

  async function fetchGooglePlacePhotosList(googlePlaceId, expectedPlace) {
    const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!key || !googlePlaceId || !/^[A-Za-z0-9_-]{1,255}$/.test(googlePlaceId)) return [];
    try {
      const detailRes = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`, {
        signal: AbortSignal.timeout(5000),
        headers: { 'x-goog-api-key': key, 'x-goog-fieldmask': 'photos,googleMapsUri,displayName,location' },
      });
      if (!detailRes.ok) return [];
      const { photos = [], googleMapsUri, displayName, location } = await detailRes.json();
      if (!matchesPlacePhoto(expectedPlace, { name: displayName?.text, location }).matches) return [];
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
    const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!key || !place?.name || place.latitude == null || place.longitude == null) return null;
    try {
      const cacheKey = `verified-google-place-id:v1:${encodeURIComponent(String(place.slug || place.name).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 120))}`;
      const cached = await cachedExternal(database, cacheKey, 'Google Places', 24 * 60 * 60 * 1000, () => tracked(database, 'Google Places', 'places:searchText verified place', async () => {
        const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          signal: AbortSignal.timeout(5000),
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key,
            'x-goog-fieldmask': 'places.id,places.displayName,places.formattedAddress,places.location',
          },
          body: JSON.stringify({
            textQuery: `${place.name}${place.province ? `, ${place.province}` : ''}, Costa Rica`,
            languageCode: 'es', regionCode: 'CR', pageSize: 5,
            locationRestriction: { rectangle: {
              low: { latitude: 8, longitude: -86 }, high: { latitude: 11.3, longitude: -82.45 },
            } },
          }),
        });
        if (!response.ok) throw Object.assign(new Error('Google Places no disponible'), { upstreamStatus: response.status });
        const places = (await response.json()).places ?? [];
        const ranked = places.map((candidate) => ({
          candidate,
          match: matchesPlacePhoto(place, { name: candidate.displayName?.text, location: candidate.location }),
        })).filter(({ candidate, match }) => candidate.id && match.matches)
          .sort((a, b) => b.match.similarity - a.match.similarity || (a.match.distanceKm ?? 0) - (b.match.distanceKm ?? 0));
        return ranked[0]?.candidate.id ?? null;
      }), { ttlForData: (data) => data ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000 });
      return cached.data ?? null;
    } catch {
      return null;
    }
  }

  async function fetchWikipediaPhoto(placeName) {
    const title = String(placeName ?? '').trim().slice(0, 120);
    if (!title) return null;
    const endpoint = `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const response = await fetch(endpoint, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json', 'User-Agent': 'RUTEA-CostaRica/1.0' },
    });
    if (!response.ok) return null;
    const page = await response.json();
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

  async function resolvePlacePhoto({ slug = '', name = '', province = '', googlePlaceId = '', latitude = null, longitude = null } = {}) {
    const PHOTO_TTL_MS = 7 * 24 * 60 * 60 * 1000;
    const place = { slug, name, province, latitude, longitude };
    if (!slug || !name) return { photo: null, photos: [], status: 'not_found' };
    const { rows: [catalogPhoto] } = await database.query(`select photo_url, photo_source, photo_credit, photo_license, photo_verified from rutea.places where slug = $1`, [slug]).catch(() => ({ rows: [] }));
    if (catalogPhoto?.photo_url && catalogPhoto.photo_verified && isVerifiableSource(catalogPhoto.photo_source)) {
      const photo = { url: catalogPhoto.photo_url, source: catalogPhoto.photo_source, author: catalogPhoto.photo_credit, license: catalogPhoto.photo_license, sourceUrl: catalogPhoto.photo_url };
      return { photo, photos: [photo], cached: true, status: 'cached' };
    }
    const community = async () => {
      const { rows } = await database.query(`select ph.image_url as url, ph.caption as title, u.display_name as author from rutea.community_photos ph join rutea.users u on u.id = ph.user_id where ph.place_slug = $1 and ph.visibility = 'public' and ph.status = 'aprobada' order by ph.created_at desc limit 6`, [slug]).catch(() => ({ rows: [] }));
      return rows.map((photo) => ({ ...photo, source: 'Comunidad', sourceUrl: '#vista=comunidad', license: 'Aporte comunitario' }));
    };
    const id = googlePlaceId || await findGooglePlaceIdForPhoto(place);
    if (id && process.env.GOOGLE_PLACES_API_KEY?.trim()) {
      const cachedGoogle = await cachedExternal(database, `verified-google-photo:v1:${encodeURIComponent(id)}`, 'Google Places', 5 * 60 * 1000,
        () => tracked(database, 'Google Places', 'places photos:verified', () => fetchGooglePlacePhotosList(id, place)),
        { ttlForData: (data) => data?.length ? 5 * 60 * 1000 : 2 * 60 * 1000 }).catch(() => ({ data: [] }));
      const googlePhotos = cachedGoogle.data ?? [];
      if (googlePhotos.length) {
        await database.query(`update rutea.places set photo_url = null, photo_source = 'Google Places', photo_credit = $2, photo_license = 'Google Places', photo_verified = true where slug = $1`, [slug, googlePhotos[0].author]).catch(() => {});
        return { photo: googlePhotos[0], photos: googlePhotos, cached: false, noStore: true, status: 'active' };
      }
    }
    const cached = await cachedExternal(database, `verified-place-photos:v1:${slug}`, 'Verified Place Photos', PHOTO_TTL_MS, async () => {
      const candidates = await tracked(database, 'Wikimedia Commons', '/w/api.php:exact-place', () => searchCommonsExactPhotos(name, province, 12)).catch(() => []);
      const photos = [];
      const urls = new Set();
      for (const photo of candidates) {
        if (!photo?.url || urls.has(photo.url)) continue;
        const { rows: [assigned] } = await database.query('select slug from rutea.places where photo_url = $1 and slug <> $2 limit 1', [photo.url, slug]).catch(() => ({ rows: [] }));
        if (assigned) continue;
        urls.add(photo.url);
        photos.push(photo);
      }
      return { photo: photos[0] ?? null, photos };
    }, { ttlForData: (data) => data?.photos?.length ? PHOTO_TTL_MS : 15 * 60 * 1000 });
    const photos = cached.data?.photos ?? [];
    if (photos.length) {
      const photo = photos[0];
      if (isVerifiableSource(photo.source)) await database.query(`update rutea.places set photo_url = $2, photo_source = $3, photo_credit = $4, photo_license = $5, photo_verified = true where slug = $1 and not exists (select 1 from rutea.places other where other.photo_url = $2 and other.slug <> $1)`, [slug, photo.url, photo.source, photo.author ?? null, photo.license ?? null]).catch(() => {});
      return { photo, photos, cached: Boolean(cached.cached), status: cached.cached ? 'cached' : 'active' };
    }
    const communityPhotos = await community();
    return { photo: communityPhotos[0] ?? null, photos: communityPhotos, status: communityPhotos.length ? 'active' : 'not_found' };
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
