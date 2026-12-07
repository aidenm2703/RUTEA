const { cachedExternal } = require('./externalCache');
const { tracked } = require('./integrationLogs');

function createElevationService(database) {
  async function lookup(points) {
    if (!Array.isArray(points) || points.length < 1 || points.length > 50) throw new RangeError('Indica entre 1 y 50 puntos.');
    const locations = points.map((item) => ({ latitude: Number(item.lat), longitude: Number(item.lon) }));
    if (locations.some(({ latitude, longitude }) => !Number.isFinite(latitude) || !Number.isFinite(longitude)
      || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)) throw new TypeError('Coordenadas inválidas.');
    const key = 'elevation:' + locations.map(({ latitude, longitude }) => `${latitude.toFixed(4)},${longitude.toFixed(4)}`).join(';');
    const cached = await cachedExternal(database, key, 'Open-Elevation', 30 * 24 * 60 * 60 * 1000, () => tracked(
      database, 'Open-Elevation', '/api/v1/lookup', async () => {
        const response = await fetch('https://api.open-elevation.com/api/v1/lookup', {
          method: 'POST', signal: AbortSignal.timeout(10000),
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ locations }),
        });
        if (!response.ok) throw Object.assign(new Error('Open-Elevation no disponible'), { upstreamStatus: response.status });
        const payload = await response.json();
        if (!Array.isArray(payload.results) || payload.results.length !== locations.length) throw new Error('Respuesta de elevación inválida.');
        return payload.results.map((result, index) => ({ ...points[index], elevationMeters: Number(result.elevation) }));
      },
    ));
    return { points: cached.data, cached: cached.cached, source: 'https://open-elevation.com/' };
  }
  return { lookup };
}

module.exports = { createElevationService };
