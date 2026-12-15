const { tracked } = require('./integrationLogs');
const { cachedExternal } = require('./externalCache');
const source = 'https://open-meteo.com/en/docs';
const ttl = 30 * 60 * 1000;
const fields = ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max'];
const airFields = ['pm10', 'pm2_5', 'us_aqi', 'uv_index'];

function retryAfterMs(response) {
  const value = response.headers.get('retry-after');
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}

async function getForecast(lat, lon, days) {
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180
    || !Number.isInteger(days) || days < 1 || days > 16) throw new RangeError('Pronóstico inválido');
  const url = new URL(process.env.OPEN_METEO_URL || 'https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'America/Costa_Rica', forecast_days: days, daily: fields.join(',') });
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Object.assign(new Error('Open-Meteo no disponible'), {
    upstreamStatus: response.status,
    retryAfterMs: retryAfterMs(response),
  });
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
  if (!response.ok) throw Object.assign(new Error('Open-Meteo Air Quality no disponible'), {
    upstreamStatus: response.status,
    retryAfterMs: retryAfterMs(response),
  });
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

async function getCurrentWeather(lat, lon) {
  const url = new URL(process.env.OPEN_METEO_URL || 'https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'America/Costa_Rica', current: 'temperature_2m,apparent_temperature,precipitation,weather_code' })
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw Object.assign(new Error('Open-Meteo no disponible'), { upstreamStatus: response.status })
  const { current } = await response.json()
  if (!Number.isFinite(current?.temperature_2m)) throw new Error('Clima actual inválido')
  return { time: current.time, temperatureCelsius: current.temperature_2m, feelsLikeCelsius: current.apparent_temperature, precipitationMm: current.precipitation, code: current.weather_code }
}

function createWeatherService(database) {
  const requests = new Map();
  const cooldowns = new Map();

  async function cachedRequest(key, provider, endpoint, loader) {
    if (requests.has(key)) return requests.get(key);

    const pending = cachedExternal(database, key, provider, ttl, async () => {
      const cooldownUntil = cooldowns.get(key) ?? 0;
      if (cooldownUntil > Date.now()) {
        throw Object.assign(new Error('Open-Meteo está temporalmente limitado'), { upstreamStatus: 429 });
      }

      try {
        const result = await tracked(database, provider, endpoint, loader);
        cooldowns.delete(key);
        return result;
      } catch (error) {
        if (Number(error.upstreamStatus ?? error.status) === 429) {
          const retryAfter = Number(error.retryAfterMs) || 60_000;
          cooldowns.set(key, Date.now() + Math.max(30_000, Math.min(retryAfter, 15 * 60_000)));
        }
        throw error;
      }
    }).finally(() => requests.delete(key));

    requests.set(key, pending);
    return pending;
  }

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
    try {
      const cached = await cachedRequest(`weather:forecast:${code}`, 'Open-Meteo', '/v1/forecast', async () => {
        const place = await lookupCantonCoords(code);
        if (place?.latitude == null || place.longitude == null) return null;
        return {
          place: place.name,
          provinceSlug: place.province_slug,
          days: await getForecast(place.latitude, place.longitude, 16),
        };
      });
      return cached.data && {
        ...cached.data,
        days: cached.data.days.slice(0, days),
        source,
        fetchedAt: cached.fetchedAt,
        stale: Boolean(cached.stale),
      };
    } catch {
      return null;
    }
  }

  async function airQualityForCanton(code, days = 2) {
    try {
      const cached = await cachedRequest(`weather:air:${code}`, 'Open-Meteo Air Quality', '/v1/air-quality', async () => {
        const place = await lookupCantonCoords(code);
        if (place?.latitude == null || place.longitude == null) return null;
        return {
          place: place.name,
          provinceSlug: place.province_slug,
          ...(await getAirQuality(place.latitude, place.longitude, Math.min(days, 5))),
        };
      });
      return cached.data && {
        ...cached.data,
        source: 'https://open-meteo.com/en/docs/air-quality-api',
        fetchedAt: cached.fetchedAt,
        stale: Boolean(cached.stale),
      };
    } catch {
      return null;
    }
  }

  async function forCoordinates(lat, lon) {
    if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) return null
    const keyLat = Number(lat.toFixed(2))
    const keyLon = Number(lon.toFixed(2))
    try {
      const cached = await cachedRequest(`weather:current:${keyLat}:${keyLon}`, 'Open-Meteo', '/v1/forecast', async () => {
        const [current, days] = await Promise.all([getCurrentWeather(keyLat, keyLon), getForecast(keyLat, keyLon, 3)])
        return { current, days }
      })
      return cached.data && { ...cached.data, place: 'tu ubicación actual', source, fetchedAt: cached.fetchedAt, stale: Boolean(cached.stale) }
    } catch { return null }
  }

  async function airQualityForCoordinates(lat, lon, days = 2) {
    if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) return null
    const keyLat = Number(lat.toFixed(2))
    const keyLon = Number(lon.toFixed(2))
    try {
      const cached = await cachedRequest(`weather:air:${keyLat}:${keyLon}`, 'Open-Meteo Air Quality', '/v1/air-quality', async () => ({
        place: 'tu ubicación actual',
        ...(await getAirQuality(keyLat, keyLon, Math.min(days, 5))),
      }))
      return cached.data && {
        ...cached.data,
        source: 'https://open-meteo.com/en/docs/air-quality-api',
        fetchedAt: cached.fetchedAt,
        stale: Boolean(cached.stale),
      }
    } catch { return null }
  }

  return { forCanton, airQualityForCanton, forCoordinates, airQualityForCoordinates };
}

function packingRules(days) {
  return [
    ...(days.some(({ rainProbability }) => rainProbability >= 60) ? ['Lleva impermeable y protege tus dispositivos.'] : []),
    ...(days.some(({ minCelsius }) => minCelsius !== null && minCelsius <= 16) ? ['Lleva una capa abrigada.'] : []),
    ...(days.some(({ maxCelsius }) => maxCelsius !== null && maxCelsius >= 28) ? ['Lleva agua y ropa ligera.'] : []),
  ];
}
module.exports = { getForecast, getAirQuality, getCurrentWeather, createWeatherService, packingRules, source };
