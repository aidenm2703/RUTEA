const { tracked } = require('./integrationLogs');
const { cachedExternal } = require('./externalCache');

const TTL_MS = 60 * 60 * 1000;

async function fetchInaturalist({ lat, lon, radiusKm = 25, iconicTaxon, query }) {
  const base = process.env.INATURALIST_API_URL || 'https://api.inaturalist.org/v1';
  const url = new URL(`${base}/observations`);
  const params = new URLSearchParams({
    quality_grade: 'research',
    per_page: '12',
    order_by: 'observed_on',
    locale: 'es',
    ...(lat != null && lon != null ? { lat: String(lat), lng: String(lon), radius: String(radiusKm) } : { place_id: '6924' }),
    ...(iconicTaxon ? { iconic_taxa: iconicTaxon } : {}),
    ...(query ? { q: query } : {}),
  });
  url.search = params;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
  if (!response.ok) throw Object.assign(new Error('iNaturalist no disponible'), { upstreamStatus: response.status });
  const payload = await response.json();
  return (payload.results ?? []).map((obs) => {
    const photo = obs.photos?.[0];
    return {
      source: 'iNaturalist',
      id: obs.id,
      commonName: obs.taxon?.preferred_common_name || obs.taxon?.name || 'Especie registrada',
      scientificName: obs.taxon?.name || '',
      iconicTaxon: obs.taxon?.iconic_taxon_name || 'Unknown',
      observedOn: obs.observed_on || null,
      placeGuess: obs.place_guess || 'Costa Rica',
      photoUrl: photo?.url ? photo.url.replace('square', 'medium') : null,
      attribution: photo?.attribution || 'Colaborador iNaturalist',
      licenseCode: photo?.license_code || null,
      url: `https://www.inaturalist.org/observations/${obs.id}`,
    };
  });
}

async function fetchGbif({ lat, lon, query }) {
  const base = process.env.GBIF_API_URL || 'https://api.gbif.org/v1';
  const url = new URL(`${base}/occurrence/search`);
  const params = new URLSearchParams({
    country: 'CR',
    limit: '12',
    hasCoordinate: 'true',
    ...(lat != null && lon != null
      ? {
          decimalLatitude: `${(lat - 0.25).toFixed(3)},${(lat + 0.25).toFixed(3)}`,
          decimalLongitude: `${(lon - 0.25).toFixed(3)},${(lon + 0.25).toFixed(3)}`,
        }
      : {}),
    ...(query ? { q: query } : {}),
  });
  url.search = params;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
  if (!response.ok) throw Object.assign(new Error('GBIF no disponible'), { upstreamStatus: response.status });
  const payload = await response.json();
  return {
    totalInArea: payload.count ?? 0,
    records: (payload.results ?? []).map((rec) => ({
      source: 'GBIF',
      key: rec.key,
      scientificName: rec.species || rec.scientificName || 'Registro biológico',
      vernacularName: rec.vernacularName || null,
      kingdom: rec.kingdom || null,
      family: rec.family || null,
      locality: rec.stateProvince || rec.locality || 'Costa Rica',
      eventDate: rec.eventDate ? String(rec.eventDate).slice(0, 10) : null,
      url: `https://www.gbif.org/occurrence/${rec.key}`,
    })),
  };
}

async function fetchEbird({ lat, lon, radiusKm = 25 }) {
  const apiKey = process.env.EBIRD_API_KEY?.trim();
  if (!apiKey) return { configured: false, birds: [] };
  const base = process.env.EBIRD_API_URL || 'https://api.ebird.org/v2';
  const url = lat != null && lon != null
    ? `${base}/data/obs/geo/recent?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lon)}&dist=${encodeURIComponent(Math.min(radiusKm, 50))}&maxResults=12&sppLocale=es`
    : `${base}/data/obs/CR/recent?maxResults=12&sppLocale=es`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: { 'X-eBirdApiToken': apiKey },
  });
  if (!response.ok) throw Object.assign(new Error('eBird no disponible'), { upstreamStatus: response.status });
  const list = await response.json();
  return {
    configured: true,
    birds: (Array.isArray(list) ? list : []).map((obs) => ({
      source: 'eBird',
      speciesCode: obs.speciesCode,
      commonName: obs.comName,
      scientificName: obs.sciName,
      locationName: obs.locName,
      observedAt: obs.obsDt,
      count: obs.howMany ?? 1,
      url: `https://ebird.org/species/${obs.speciesCode}`,
    })),
  };
}

function createBiodiversityService(database) {
  async function explore({ lat = null, lon = null, iconicTaxon = '', query = '' } = {}) {
    const cacheTag = `${lat ?? 'cr'}:${lon ?? 'cr'}:${iconicTaxon || 'all'}:${query.toLowerCase().slice(0, 40)}`;
    const ebirdConfigured = Boolean(process.env.EBIRD_API_KEY?.trim());
    // Separate old "not configured" payloads from requests made after a key is added.
    const ebirdCacheKey = `ebird:${lat ?? 'cr'}:${lon ?? 'cr'}:${ebirdConfigured ? 'configured' : 'unconfigured'}`;
    const [inat, gbif, ebird] = await Promise.all([
      cachedExternal(database, `inat:${cacheTag}`, 'iNaturalist', TTL_MS, () =>
        tracked(database, 'iNaturalist', '/v1/observations', () => fetchInaturalist({ lat, lon, iconicTaxon, query })))
        .catch(() => ({ data: [], stale: true, failed: true })),
      cachedExternal(database, `gbif:${cacheTag}`, 'GBIF', TTL_MS, () =>
        tracked(database, 'GBIF', '/v1/occurrence/search', () => fetchGbif({ lat, lon, query })))
        .catch(() => ({ data: { totalInArea: 0, records: [] }, stale: true, failed: true })),
      cachedExternal(database, ebirdCacheKey, 'eBird', TTL_MS, () =>
        tracked(database, 'eBird', '/v2/data/obs/recent', () => fetchEbird({ lat, lon })))
        .catch(() => ({ data: { configured: ebirdConfigured, birds: [] }, stale: true, failed: true })),
    ]);

    const sourceStatus = (result, count) => ({
      status: result.failed ? 'error' : result.cached ? 'cached' : 'active',
      stale: Boolean(result.stale),
      records: count,
    });
    const inatRecords = inat.data ?? [];
    const gbifData = gbif.data ?? { totalInArea: 0, records: [] };
    const ebirdData = ebird.data ?? { configured: false, birds: [] };

    return {
      inaturalist: inatRecords,
      gbif: gbifData,
      ebird: ebirdData,
      sources: {
        inaturalist: sourceStatus(inat, inatRecords.length),
        gbif: sourceStatus(gbif, gbifData.records?.length ?? 0),
        ebird: { ...sourceStatus(ebird, ebirdData.birds?.length ?? 0), configured: ebirdData.configured },
      },
      attributions: [
        { name: 'iNaturalist', url: 'https://www.inaturalist.org/' },
        { name: 'GBIF', url: 'https://www.gbif.org/' },
        { name: 'eBird (Cornell Lab of Ornithology)', url: 'https://ebird.org/' },
      ],
    };
  }

  return { explore };
}

module.exports = { fetchInaturalist, fetchGbif, fetchEbird, createBiodiversityService };
