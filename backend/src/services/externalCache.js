const memoryCache = new Map();

/**
 * Retrieves cached external API data from memory or PostgreSQL `rutea.external_cache`,
 * or invokes `loader()` and stores the JSON result for `ttlMs`.
 */
async function cachedExternal(database, cacheKey, provider, ttlMs, loader, options = {}) {
  const ttlForData = options.ttlForData ?? (() => ttlMs);
  const ttl = (data) => Math.max(1000, Number(ttlForData(data)) || ttlMs);
  const now = Date.now();
  const mem = memoryCache.get(cacheKey);
  if (mem && mem.expiresAt > now) {
    return { data: mem.data, cached: true, fetchedAt: mem.fetchedAt };
  }

  if (database) {
    try {
      const { rows: [row] } = await database.query(
        'select payload, fetched_at from rutea.external_cache where cache_key = $1 and expires_at > now()',
        [cacheKey],
      );
      if (row) {
        const fetchedAt = new Date(row.fetched_at).toISOString();
        memoryCache.set(cacheKey, { data: row.payload, fetchedAt, expiresAt: now + Math.min(ttl(row.payload), 300000) });
        return { data: row.payload, cached: true, fetchedAt };
      }
    } catch {
      // Fall through to live fetch if cache table does not exist in minimal unit test DBs.
    }
  }

  try {
    const data = await loader();
    const fetchedAt = new Date().toISOString();
    const dataTtlMs = ttl(data);
    memoryCache.set(cacheKey, { data, fetchedAt, expiresAt: now + dataTtlMs });
    if (database && data != null) {
      const expiresAt = new Date(now + dataTtlMs).toISOString();
      await database.query(
        `insert into rutea.external_cache (cache_key, provider, payload, fetched_at, expires_at)
         values ($1, $2, $3::jsonb, now(), $4)
         on conflict (cache_key) do update set payload = excluded.payload, fetched_at = now(), expires_at = excluded.expires_at`,
        [cacheKey, provider, JSON.stringify(data), expiresAt],
      ).catch(() => {});
    }
    return { data, cached: false, fetchedAt };
  } catch (error) {
    if (database) {
      try {
        const { rows: [stale] } = await database.query(
          'select payload, fetched_at from rutea.external_cache where cache_key = $1',
          [cacheKey],
        );
        if (stale) {
          return { data: stale.payload, cached: true, stale: true, fetchedAt: new Date(stale.fetched_at).toISOString() };
        }
      } catch {
        // Ignore stale lookup errors.
      }
    }
    if (mem) {
      return { data: mem.data, cached: true, stale: true, fetchedAt: mem.fetchedAt };
    }
    throw error;
  }
}

function clearMemoryCache() {
  memoryCache.clear();
}

module.exports = { cachedExternal, clearMemoryCache };
