const { tracked } = require('./integrationLogs');
const source = 'https://api.hacienda.go.cr/indicadores/tc/dolar';
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());

async function fetchRate(url = process.env.HACIENDA_TC_URL || source) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!response.ok) throw Object.assign(new Error('Hacienda no disponible'), { upstreamStatus: response.status });
  const { compra, venta } = await response.json();
  if (typeof compra?.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(compra.fecha)
    || compra.fecha !== venta?.fecha || compra.fecha > today()
    || ![compra.valor, venta.valor].every((value) => Number.isFinite(value) && value > 0)) {
    throw new Error('Respuesta inválida de Hacienda');
  }
  return { compra: compra.valor, venta: venta.valor, fecha: compra.fecha };
}

function createExchangeRateService(database) {
  let pending;
  async function refresh() {
    if (!pending) pending = (async () => {
      const rate = await tracked(database, 'Hacienda', '/indicadores/tc/dolar', fetchRate);
      await database.query(`
        insert into rutea.exchange_rates(fecha, moneda, compra, venta, fuente)
        values ($1, 'USD', $2, $3, 'Hacienda')
        on conflict (fecha, moneda) do update set compra=excluded.compra, venta=excluded.venta,
          fuente=excluded.fuente, fetched_at=now()
      `, [rate.fecha, rate.compra, rate.venta]);
      return { ...rate, fuente: 'Hacienda', stale: rate.fecha !== today() };
    })().finally(() => { pending = undefined; });
    return pending;
  }
  async function get(force = false) {
    const { rows: [last] } = await database.query(`
      select fecha::text, compra::float8, venta::float8, fuente
      from rutea.exchange_rates where moneda='USD' order by fecha desc limit 1
    `);
    if (!force && last?.fecha === today()) return { ...last, stale: false };
    try {
      const fresh = await refresh();
      return last && last.fecha > fresh.fecha ? { ...last, stale: true } : fresh;
    } catch { return last ? { ...last, stale: true } : null; }
  }
  return { get };
}
module.exports = { fetchRate, createExchangeRateService, source };
