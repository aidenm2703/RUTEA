const { cachedExternal } = require('./externalCache');
const { tracked } = require('./integrationLogs');

const query = new URLSearchParams({ format: 'geojson', minlatitude: '8', maxlatitude: '11.5', minlongitude: '-86', maxlongitude: '-82.5' });

function createEarthquakeService(database) {
  async function recent() {
    const cached = await cachedExternal(database, 'earthquakes:costarica:30d', 'USGS', 10 * 60 * 1000, () => tracked(
      database, 'USGS', '/fdsnws/event/1/query', async () => {
        const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?${query}`;
        const response = await fetch(url, { signal: AbortSignal.timeout(9000), headers: { Accept: 'application/geo+json' } });
        if (!response.ok) throw Object.assign(new Error('USGS no disponible'), { upstreamStatus: response.status });
        const payload = await response.json();
        return (payload.features ?? []).map((feature) => ({
          id: feature.id,
          magnitude: feature.properties?.mag,
          place: feature.properties?.place,
          time: feature.properties?.time ? new Date(feature.properties.time).toISOString() : null,
          url: feature.properties?.url,
          coordinates: feature.geometry?.coordinates ?? [],
        })).slice(0, 50);
      },
    ));
    return { earthquakes: cached.data ?? [], cached: cached.cached, stale: cached.stale ?? false,
      source: 'https://earthquake.usgs.gov/' };
  }
  return { recent };
}

module.exports = { createEarthquakeService };
