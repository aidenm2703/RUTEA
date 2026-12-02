const { tracked } = require('./integrationLogs');
const source = 'https://open-meteo.com/';
const ttl = 30 * 60 * 1000;
const fields = ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max'];
const airFields = ['pm10', 'pm2_5', 'us_aqi', 'uv_index'];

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

async function getAirQuality(lat, lon, days = 2) {
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180
    || !Number.isInteger(days) || days < 1 || days > 5) throw new RangeError('Parámetros de calidad del aire inválidos');
  const url = new URL(process.env.OPEN_METEO_AIR_URL || 'https://air-quality-api.open-meteo.com/v1/air-quality');
  url.search = new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'America/Costa_Rica', forecast_days: days, hourly: airFields.join(',') });
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Object.assign(new Error('Open-Meteo Air Quality no disponible'), { upstreamStatus: response.status });
  const { hourly } = await response.json();
  if (!Array.isArray(hourly?.time) || !hourly.time.length) throw new Error('Calidad del aire inválida');
  const validValues = (arr) => (Array.isArray(arr) ? arr.filter((v) => Number.isFinite(v)) : []);
  const avg = (arr) => (arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null);
  const max = (arr) => (arr.length ? Math.max(...arr) : null);
  const usAqi = validValues(hourly.us_aqi);
  const pm25 = validValues(hourly.pm2_5);
  const pm10 = validValues(hourly.pm10);
  const uv = validValues(hourly.uv_index);
  const maxAqi = max(usAqi);
  const category = maxAqi == null ? 'Desconocido'
    : maxAqi <= 50 ? 'Buena'
    : maxAqi <= 100 ? 'Moderada'
    : maxAqi <= 150 ? 'Sensible para grupos vulnerables'
    : 'Poco saludable';
  return {
    aqiAvg: avg(usAqi),
    aqiMax: maxAqi,
    pm25Avg: avg(pm25),
    pm10Avg: avg(pm10),
    uvMax: max(uv),
    category,
  };
}

function createWeatherService(database) {
  const cache = new Map();
  const airCache = new Map();
  const requests = new Map();

  async function lookupCantonCoords(code) {
    const { rows: [place] } = await database.query(`
      select c.name, c.province_slug, point.latitude, point.longitude
      from rutea.cantons c
      left join lateral (
        select p.latitude::float8, p.longitude::float8 from rutea.places p
        where p.canton_code = c.code and p.latitude is not null and p.longitude is not null
        order by p.slug limit 1
      ) point on true where c.code = $1
    `, [code]);
    return place;
  }

  async function forCanton(code, days) {
    const prior = cache.get(code);
    if (prior && Date.now() - prior.timestamp < ttl) return { ...prior.result, days: prior.result.days.slice(0, days) };
    if (!requests.has(code)) requests.set(code, (async () => {
      const place = await lookupCantonCoords(code);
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

  async function airQualityForCanton(code, days = 2) {
    const prior = airCache.get(code);
    if (prior && Date.now() - prior.timestamp < ttl) return prior.result;
    const place = await lookupCantonCoords(code);
    if (place?.latitude == null || place.longitude == null) return null;
    try {
      const air = await tracked(database, 'Open-Meteo Air Quality', '/v1/air-quality', () => getAirQuality(place.latitude, place.longitude, Math.min(days, 5)));
      const result = { place: place.name, provinceSlug: place.province_slug, ...air, source: 'https://open-meteo.com/en/docs/air-quality-api', fetchedAt: new Date().toISOString(), stale: false };
      airCache.set(code, { timestamp: Date.now(), result });
      return result;
    } catch {
      return prior ? { ...prior.result, stale: true } : null;
    }
  }

  return { forCanton, airQualityForCanton };
}

function packingRules(days) {
  return [
    ...(days.some(({ rainProbability }) => rainProbability >= 60) ? ['Lleva impermeable y protege tus dispositivos.'] : []),
    ...(days.some(({ minCelsius }) => minCelsius !== null && minCelsius <= 16) ? ['Lleva una capa abrigada.'] : []),
    ...(days.some(({ maxCelsius }) => maxCelsius !== null && maxCelsius >= 28) ? ['Lleva agua y ropa ligera.'] : []),
  ];
}
module.exports = { getForecast, getAirQuality, createWeatherService, packingRules, source };
