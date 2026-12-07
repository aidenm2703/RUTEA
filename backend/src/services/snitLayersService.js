const { cachedExternal } = require('./externalCache');

function configuredLayers() {
  const raw = process.env.SNIT_GEOJSON_LAYERS?.trim();
  if (!raw) return [];
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error('SNIT_GEOJSON_LAYERS debe ser JSON válido.'); }
  if (!Array.isArray(parsed) || parsed.length > 8) throw new Error('Configura como máximo ocho capas GeoJSON SNIT.');
  return parsed.map((layer) => {
    const url = new URL(layer.url);
    if (!/^[a-z0-9-]{1,40}$/.test(layer.id) || typeof layer.name !== 'string' || !layer.name.trim()
      || url.protocol !== 'https:' || url.username || url.password) throw new Error('Definición inválida de capa SNIT.');
    return { id: layer.id, name: layer.name.trim().slice(0, 80), url: url.href };
  });
}

function createSnitLayersService(database) {
  async function list() {
    return configuredLayers().map(({ id, name }) => ({ id, name }));
  }
  async function get(id) {
    const layer = configuredLayers().find((item) => item.id === id);
    if (!layer) return null;
    const cached = await cachedExternal(database, `snit-geojson:${layer.id}`, 'SNIT', 60 * 60 * 1000, async () => {
      const response = await fetch(layer.url, { signal: AbortSignal.timeout(12000), headers: { Accept: 'application/geo+json, application/json' } });
      if (!response.ok) throw Object.assign(new Error('Capa SNIT no disponible'), { upstreamStatus: response.status });
      const geojson = await response.json();
      if (!['FeatureCollection', 'Feature'].includes(geojson.type)) throw new Error('La capa no devolvió GeoJSON.');
      return geojson;
    });
    return { id: layer.id, name: layer.name, geojson: cached.data, cached: cached.cached, source: layer.url };
  }
  return { list, get };
}

module.exports = { configuredLayers, createSnitLayersService };
