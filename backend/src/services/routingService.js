const { tracked } = require('./integrationLogs');
const { cachedExternal } = require('./externalCache');

const DEFAULT_ORS_BASE = 'https://api.heigit.org/openrouteservice';
const BOMBEROS_WP_URL = 'https://www.bomberos.go.cr/wp-json/wp/v2/posts?per_page=5';
const TTL_ROUTE_MS = 6 * 60 * 60 * 1000;
const TTL_SAFETY_MS = 6 * 60 * 60 * 1000;

function resolveOrsBase() {
  const configured = process.env.OPENROUTESERVICE_API_URL?.trim();
  if (!configured) return DEFAULT_ORS_BASE;
  try {
    const url = new URL(configured);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href.replace(/\/+$/, '');
  } catch { /* Use the free public ORS mirror for malformed local configuration. */ }
  return DEFAULT_ORS_BASE;
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function fetchOrsRoute(coordinates, profile = 'driving-car') {
  const apiKey = process.env.OPENROUTESERVICE_API_KEY?.trim();
  if (!apiKey) return null;
  const allowed = ['driving-car', 'foot-walking', 'cycling-regular', 'wheelchair'];
  const safeProfile = allowed.includes(profile) ? profile : 'driving-car';
  const base = resolveOrsBase();
  const response = await fetch(`${base}/v2/directions/${safeProfile}/geojson`, {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ coordinates }),
  });
  if (!response.ok) throw Object.assign(new Error('OpenRouteService no disponible'), { upstreamStatus: response.status });
  const geo = await response.json();
  const feat = geo.features?.[0];
  const summary = feat?.properties?.summary;
  if (!summary) throw new Error('Ruta inválida de OpenRouteService');
  return {
    provider: 'OpenRouteService',
    profile: safeProfile,
    distanceKm: Number((summary.distance / 1000).toFixed(2)),
    durationMinutes: Math.round(summary.duration / 60),
    geometry: feat.geometry?.coordinates ?? [],
    isEstimate: false,
    sourceUrl: 'https://openrouteservice.org/',
  };
}

async function fetchGoogleRoute(origin, destination) {
  const key = process.env.GOOGLE_ROUTES_API_KEY?.trim();
  if (!key) return null;
  const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters',
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lon } } },
      destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lon } } },
      travelMode: 'DRIVE',
    }),
  });
  if (!response.ok) throw Object.assign(new Error('Google Routes no disponible'), { upstreamStatus: response.status });
  const data = await response.json();
  const route = data.routes?.[0];
  if (!route) return null;
  const seconds = Number(String(route.duration || '0s').replace('s', ''));
  return {
    provider: 'Google Routes',
    distanceKm: Number(((route.distanceMeters ?? 0) / 1000).toFixed(2)),
    durationMinutes: Math.round(seconds / 60),
    isEstimate: false,
    sourceUrl: 'https://developers.google.com/maps/documentation/routes',
  };
}

async function fetchOsrmRoute(points, profile = 'driving-car') {
  const coordinates = points.map(({ lat, lon }) => `${Number(lon)},${Number(lat)}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`;
  const response = await fetch(url, { signal: AbortSignal.timeout(9000), headers: { Accept: 'application/json' } });
  if (!response.ok) throw Object.assign(new Error('OSRM no disponible'), { upstreamStatus: response.status });
  const payload = await response.json();
  const route = payload.routes?.[0];
  if (payload.code !== 'Ok' || !route) return null;
  return {
    provider: 'OSRM', profile,
    distanceKm: Number((route.distance / 1000).toFixed(2)),
    durationMinutes: Math.round(route.duration / 60),
    geometry: route.geometry?.coordinates ?? [],
    isEstimate: false,
    sourceUrl: 'https://project-osrm.org/',
  };
}

async function fetchBomberosNotices() {
  const configured = process.env.BOMBEROS_DATA_URL?.trim();
  let sourceUrl = BOMBEROS_WP_URL;
  if (configured) {
    try {
      const base = new URL(configured);
      if (base.protocol === 'https:' && !base.username && !base.password) {
        sourceUrl = base.pathname.includes('/wp-json/wp/v2/posts')
          ? base.href
          : new URL('wp-json/wp/v2/posts?per_page=5', `${base.href.replace(/\/+$/, '')}/`).href;
      }
    } catch { /* Use the official default URL for malformed local configuration. */ }
  }
  const response = await fetch(sourceUrl, {
    signal: AbortSignal.timeout(8000),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw Object.assign(new Error('Bomberos no disponible'), { upstreamStatus: response.status });
  const posts = await response.json();
  const stripHtml = (s = '') => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return (Array.isArray(posts) ? posts : []).map((p) => ({
    id: p.id,
    date: String(p.date || '').slice(0, 10),
    title: stripHtml(p.title?.rendered || 'Aviso público'),
    excerpt: stripHtml(p.excerpt?.rendered || '').slice(0, 200),
    url: p.link || 'https://www.bomberos.go.cr/',
  }));
}

function createRoutingService(database) {
  async function calculateRoute(points, profile = 'driving-car') {
    if (!Array.isArray(points) || points.length < 2) {
      throw new RangeError('Se requieren al menos dos puntos con coordenadas');
    }
    const coords = points.map((p) => [Number(p.lon), Number(p.lat)]);
    const key = `route:${profile}:${coords.map((c) => c.map((n) => n.toFixed(3)).join(',')).join('->')}`;

    // Try Google Routes only for 2-point driving when configured & working, otherwise OpenRouteService, then Haversine fallback.
    try {
      const cached = await cachedExternal(database, key, 'Routing providers', TTL_ROUTE_MS, async () => {
        if (points.length === 2 && profile === 'driving-car' && process.env.GOOGLE_ROUTES_API_KEY?.trim()) {
          try {
            const gRoute = await tracked(database, 'Google Routes', '/directions/v2:computeRoutes', () => fetchGoogleRoute(points[0], points[1]));
            if (gRoute) return gRoute;
          } catch {
            // Fall back to OpenRouteService when Google Routes returns 403 or fails.
          }
        }
        const ors = await tracked(database, 'OpenRouteService', `/v2/directions/${profile}`, () => fetchOrsRoute(coords, profile));
        if (ors) return ors;
        const osrm = profile === 'driving-car'
          ? await tracked(database, 'OSRM', '/route/v1/driving', () => fetchOsrmRoute(points, profile))
          : null;
        if (osrm) return osrm;
        throw new Error('Sin proveedor de rutas activo');
      });
      return cached.data;
    } catch {
      let totalKm = 0;
      for (let i = 1; i < points.length; i++) {
        totalKm += haversineKm(points[i - 1], points[i]);
      }
      const roadFactor = 1.32;
      const estimatedKm = Number((totalKm * roadFactor).toFixed(2));
      const speedKmh = profile === 'foot-walking' || profile === 'wheelchair' ? 4 : profile === 'cycling-regular' ? 14 : 45;
      return {
        provider: 'Estimación geodésica (respaldo)',
        profile,
        distanceKm: estimatedKm,
        durationMinutes: Math.max(5, Math.round((estimatedKm / speedKmh) * 60)),
        geometry: coords,
        isEstimate: true,
        sourceUrl: null,
      };
    }
  }

  async function getSafetyInfo() {
    let bulletins = [];
    try {
      const cached = await cachedExternal(database, 'bomberos:notices', 'Bomberos', TTL_SAFETY_MS, () =>
        tracked(database, 'Bomberos', '/wp-json/wp/v2/posts', fetchBomberosNotices));
      bulletins = cached.data ?? [];
    } catch {
      bulletins = [];
    }
    return {
      emergencyNumber: '9-1-1',
      bomberosPhone: '118',
      source: 'Benemérito Cuerpo de Bomberos de Costa Rica',
      sourceUrl: 'https://www.bomberos.go.cr/',
      tips: [
        'Verifica alertas climáticas y condición de ríos o volcanes antes de salir.',
        'Conserva agua, calzado adecuado y un botiquín básico en rutas de montaña o parque nacional.',
      ],
      bulletins,
    };
  }

  return { calculateRoute, getSafetyInfo, haversineKm };
}

module.exports = {
  resolveOrsBase,
  haversineKm,
  fetchOrsRoute,
  fetchGoogleRoute,
  fetchOsrmRoute,
  fetchBomberosNotices,
  createRoutingService,
};
