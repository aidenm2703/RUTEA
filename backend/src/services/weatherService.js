const { tracked } = require('./integrationLogs');
const source = 'https://open-meteo.com/';
const ttl = 30 * 60 * 1000;
const fields = ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max'];

async function getForecast(lat, lon, days) {
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180
    || !Number.isInteger(days) || days < 1 || days > 16) throw new RangeError('Pronóstico inválido');
  const url = new URL(process.env.OPEN_METEO_URL || 'https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'America/Costa_Rica', forecast_days: days, daily: fields.join(',') });
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Object.assign(new Error('Open-Meteo no disponible'), { upstreamStatus: response.status });
  const { daily } = await response.json();
  if (!Array.isArray(daily?.time) || !daily.time.length || !fields.every((f) => Array.isArray(daily[f]))) throw new Error('Pronóstico inválido');
  const number = (value) => Number.isFinite(value) ? value : null;
  return daily.time.slice(0, days).map((date, i) => ({
    date, code: number(daily.weather_code[i]), minCelsius: number(daily.temperature_2m_min[i]),
    maxCelsius: number(daily.temperature_2m_max[i]), rainProbability: number(daily.precipitation_probability_max[i]),
  }));
}

function createWeatherService(database) {
  const cache = new Map();
  const requests = new Map();
  async function forCanton(code, days) {
    const prior = cache.get(code);
    if (prior && Date.now() - prior.timestamp < ttl) return { ...prior.result, days: prior.result.days.slice(0, days) };
    if (!requests.has(code)) requests.set(code, (async () => {
      const { rows: [place] } = await database.query(`
        select c.name, c.province_slug, point.latitude, point.longitude
        from rutea.cantons c
        left join lateral (
          select p.latitude::float8, p.longitude::float8 from rutea.places p
          where p.canton_code = c.code and p.latitude is not null and p.longitude is not null
          order by p.slug limit 1
        ) point on true where c.code = $1
      `, [code]);
      if (place?.latitude == null || place.longitude == null) return null;
      try {
        const days = await tracked(database, 'Open-Meteo', '/v1/forecast', () => getForecast(place.latitude, place.longitude, 16));
        const result = { place: place.name, provinceSlug: place.province_slug, days, source, fetchedAt: new Date().toISOString(), stale: false };
        cache.set(code, { timestamp: Date.now(), result });
        return result;
      } catch { return prior ? { ...prior.result, stale: true } : null; }
    })().finally(() => requests.delete(code)));
    const result = await requests.get(code);
    return result && { ...result, days: result.days.slice(0, days) };
  }
  return { forCanton };
}

function packingRules(days) {
  return [
    ...(days.some(({ rainProbability }) => rainProbability >= 60) ? ['Lleva impermeable y protege tus dispositivos.'] : []),
    ...(days.some(({ minCelsius }) => minCelsius !== null && minCelsius <= 16) ? ['Lleva una capa abrigada.'] : []),
    ...(days.some(({ maxCelsius }) => maxCelsius !== null && maxCelsius >= 28) ? ['Lleva agua y ropa ligera.'] : []),
  ];
}
module.exports = { getForecast, createWeatherService, packingRules, source };
