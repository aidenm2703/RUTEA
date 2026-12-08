const { translateUiBatch } = require('../src/services/translationService');

function createTranslationDb() {
  const cached = new Map();
  let dailyCount = 0;
  return {
    cached,
    async query(sql, params = []) {
      if (sql.includes('from rutea.content_translations')) {
        return { rows: params[1].map((id) => cached.get(`${params[0]}:${id}`)).filter(Boolean) };
      }
      if (sql.includes('from rutea.translation_daily_usage')) {
        return { rows: dailyCount ? [{ calls_count: dailyCount }] : [] };
      }
      if (sql.includes('insert into rutea.translation_daily_usage')) {
        dailyCount += params[1];
        return { rows: [] };
      }
      if (sql.includes("insert into rutea.content_translations (entity_type, entity_id, lang, field, text, source")) {
        const [id, lang, text] = params;
        cached.set(`${lang}:${id}`, { entity_id: id, text, source: 'ai' });
        return { rows: [] };
      }
      return { rows: [] };
    },
  };
}

describe('UI translation batches', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  test('translates and persists a batch, then serves it from cache', async () => {
    const database = createTranslationDb();
    const fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '["Explore", "My trips"]' }] } }] }),
    }));
    global.fetch = fetch;

    const first = await translateUiBatch({
      database,
      geminiConfig: { key: 'test-gemini-key', model: 'gemini-test' },
      strings: ['Explorar', 'Mis viajes'],
      targetLang: 'en',
    });
    expect(first.map(({ text }) => text)).toEqual(['Explore', 'My trips']);
    expect(first.every(({ translatedAuto }) => translatedAuto)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);

    const second = await translateUiBatch({ database, strings: ['Explorar', 'Mis viajes'], targetLang: 'en' });
    expect(second.map(({ text }) => text)).toEqual(['Explore', 'My trips']);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('leaves copy intact when no Explorer credential is configured', async () => {
    global.fetch = jest.fn();
    const result = await translateUiBatch({ strings: ['Explorar'], targetLang: 'fr' });
    expect(result).toEqual([{ source: 'Explorar', text: 'Explorar', translatedAuto: false }]);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
