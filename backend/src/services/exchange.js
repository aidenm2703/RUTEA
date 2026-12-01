const source = 'https://sdd.bccr.fi.cr/es/IndicadoresEconomicos/Inicio/CentroDeAyuda';
const base = 'https://apim.bccr.fi.cr/SDDE/api/Bccr.GE.SDDE.Publico.Indicadores.API';
const localDate = (date) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Costa_Rica', year: 'numeric', month: '2-digit', day: '2-digit',
}).formatToParts(date).filter(({ type }) => ['year', 'month', 'day'].includes(type))
  .reduce((parts, { type, value }) => ({ ...parts, [type]: value }), {});

function dateLabel(date) {
  const { year, month, day } = localDate(date);
  return [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
}

async function series(code, token, start, end) {
  const query = new URLSearchParams({ fechaInicio: start.replaceAll('-', '/'), fechaFin: end.replaceAll('-', '/'), idioma: 'ES' });
  const response = await fetch(base + '/indicadoresEconomicos/' + code + '/series?' + query, {
    headers: { Authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('BCCR HTTP ' + response.status);
  const result = await response.json();
  const values = result.datos?.find(({ codigoIndicador }) => Number(codigoIndicador) === code)?.series;
  if (result.estado !== true || !Array.isArray(values)) throw new Error('Serie BCCR no disponible');
  return new Map(values.flatMap(({ fecha, valorDatoPorPeriodo }) => {
    const day = typeof fecha === 'string' ? fecha.slice(0, 10) : '';
    const value = Number(valorDatoPorPeriodo);
    return /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= start && day <= end && Number.isFinite(value) && value > 0 ? [[day, value]] : [];
  }));
}

async function lastRate(database) {
  const { rows: [rate] } = await database.query(`
    select rate_date::text as date, buy::float8 as buy, sell::float8 as sell
    from rutea.exchange_rates order by rate_date desc limit 1
  `);
  return rate ? { ...rate, stale: rate.date !== dateLabel(new Date()), source } : null;
}

async function refreshRate(database, token) {
  const now = new Date();
  const start = dateLabel(new Date(now.valueOf() - 10 * 86400000));
  const end = dateLabel(now);
  const [buys, sells] = await Promise.all([series(317, token, start, end), series(318, token, start, end)]);
  const date = [...buys.keys()].filter((day) => sells.has(day)).sort().at(-1);
  if (!date) throw new Error('BCCR no publicó un par de valores para la misma fecha');
  await database.query(`
    insert into rutea.exchange_rates (rate_date, buy, sell) values ($1, $2, $3)
    on conflict (rate_date) do update set buy = excluded.buy, sell = excluded.sell, refreshed_at = now()
  `, [date, buys.get(date), sells.get(date)]);
  return lastRate(database);
}

module.exports = { lastRate, refreshRate, source };
