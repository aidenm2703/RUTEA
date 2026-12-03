const { tracked } = require('./integrationLogs');
const { cachedExternal } = require('./externalCache');

const RECOPE_CONSUMER_URL = 'https://api.recope.go.cr/ventas/precio/consumidor';
const TTL_MS = 6 * 60 * 60 * 1000;
const todayCR = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());

function resolveRecopeConsumerUrl() {
  const configured = process.env.RECOPE_DATA_URL?.trim();
  if (!configured) return RECOPE_CONSUMER_URL;
  const url = new URL(configured);
  if (url.protocol !== 'https:' || url.username || url.password) return RECOPE_CONSUMER_URL;
  // A portal root is not a JSON endpoint; retain the official API path for older local configs.
  if (url.pathname === '/' && url.hostname === 'datosabiertos.recope.go.cr') return RECOPE_CONSUMER_URL;
  return url.href;
}

function normalizeRecopeDate(rawDate, rawUpd) {
  if (typeof rawDate === 'string' && /^\d{8}$/.test(rawDate.trim())) {
    const s = rawDate.trim();
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  if (typeof rawUpd === 'string' && /^\d{4}\/\d{2}\/\d{2}$/.test(rawUpd.trim())) {
    return rawUpd.trim().replaceAll('/', '-');
  }
  return todayCR();
}

async function fetchRecopeConsumerPrices() {
  const response = await fetch(resolveRecopeConsumerUrl(), {
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw Object.assign(new Error('RECOPE no disponible'), { upstreamStatus: response.status });
  }
  const items = await response.json();
  if (!Array.isArray(items) || !items.length) {
    throw new Error('Respuesta inválida de RECOPE');
  }
  return items
    .map((item) => {
      const price = Number(String(item.preciototal ?? '').trim());
      if (!item.id || !item.nomprod || !Number.isFinite(price) || price <= 0) return null;
      return {
        id: String(item.id).trim(),
        name: String(item.nomprod).trim(),
        priceCrc: price,
        taxCrc: Number(String(item.impuesto ?? '').trim()) || null,
        effectiveDate: normalizeRecopeDate(item.fecha, item.fechaupd),
      };
    })
    .filter(Boolean);
}

function createRecopeService(database) {
  async function getFuelPrices(force = false) {
    if (!force && database) {
      try {
        const cached = await cachedExternal(database, 'recope:consumer-prices', 'RECOPE', TTL_MS, async () => {
          const prices = await tracked(database, 'RECOPE', '/ventas/precio/consumidor', fetchRecopeConsumerPrices);
          for (const p of prices) {
            await database.query(
              `insert into rutea.fuel_prices (fecha, product_id, product_name, price_crc, source)
               values ($1, $2, $3, $4, 'RECOPE')
               on conflict (fecha, product_id) do update set product_name = excluded.product_name, price_crc = excluded.price_crc, fetched_at = now()`,
              [p.effectiveDate, p.id, p.name, p.priceCrc],
            ).catch(() => {});
          }
          return {
            products: prices.filter((p) => /SUPER|PLUS 91|REGULAR|DIESEL/i.test(p.name)),
            allProductsCount: prices.length,
            source: 'RECOPE',
            sourceUrl: 'https://www.recope.go.cr/productos/precios-nacionales/tabla-precios/',
          };
        });
        return { ...cached.data, stale: Boolean(cached.stale), fetchedAt: cached.fetchedAt };
      } catch {
        // Fallback to fuel_prices table if available.
      }
    }

    try {
      const prices = await tracked(database, 'RECOPE', '/ventas/precio/consumidor', fetchRecopeConsumerPrices);
      if (database) {
        for (const p of prices) {
          await database.query(
            `insert into rutea.fuel_prices (fecha, product_id, product_name, price_crc, source)
             values ($1, $2, $3, $4, 'RECOPE')
             on conflict (fecha, product_id) do update set product_name = excluded.product_name, price_crc = excluded.price_crc, fetched_at = now()`,
            [p.effectiveDate, p.id, p.name, p.priceCrc],
          ).catch(() => {});
        }
      }
      return {
        products: prices.filter((p) => /SUPER|PLUS 91|REGULAR|DIESEL/i.test(p.name)),
        allProductsCount: prices.length,
        source: 'RECOPE',
        sourceUrl: 'https://www.recope.go.cr/productos/precios-nacionales/tabla-precios/',
        stale: false,
        fetchedAt: new Date().toISOString(),
      };
    } catch {
      if (database) {
        const { rows } = await database.query(
          `select fecha::text as effective_date, product_id as id, product_name as name, price_crc::float8 as "priceCrc"
           from rutea.fuel_prices order by fecha desc, product_name limit 10`,
        ).catch(() => ({ rows: [] }));
        if (rows.length) {
          return {
            products: rows.map((r) => ({ id: r.id, name: r.name, priceCrc: r.priceCrc, effectiveDate: r.effective_date })),
            source: 'RECOPE',
            sourceUrl: 'https://www.recope.go.cr/productos/precios-nacionales/tabla-precios/',
            stale: true,
          };
        }
      }
      return null;
    }
  }

  return { getFuelPrices };
}

module.exports = { fetchRecopeConsumerPrices, resolveRecopeConsumerUrl, createRecopeService };
