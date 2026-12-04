const { fetchEbird } = require('../src/services/biodiversityService');
const { fetchConfiguredEvents } = require('../src/services/eventsService');

afterEach(() => jest.restoreAllMocks());

test('eBird usa la URL y la cabecera X-eBirdApiToken configuradas', async () => {
  const previous = {
    EBIRD_API_URL: process.env.EBIRD_API_URL,
    EBIRD_API_KEY: process.env.EBIRD_API_KEY,
  };
  process.env.EBIRD_API_URL = 'https://birds.example.test/v2';
  process.env.EBIRD_API_KEY = 'test-ebird-token';
  const request = jest.spyOn(global, 'fetch').mockResolvedValue(Response.json([{
    speciesCode: 'y00834', comName: 'Yigüirro', sciName: 'Turdus grayi', locName: 'San José', obsDt: '2026-12-04',
  }]));

  try {
    const result = await fetchEbird({ lat: 9.93, lon: -84.08, radiusKm: 10 });
    expect(request).toHaveBeenCalledWith(expect.stringContaining('https://birds.example.test/v2/data/obs/geo/recent'),
      expect.objectContaining({ headers: { 'X-eBirdApiToken': 'test-ebird-token' } }));
    expect(result).toMatchObject({ configured: true, birds: [{ commonName: 'Yigüirro', source: 'eBird' }] });
  } finally {
    if (previous.EBIRD_API_URL === undefined) delete process.env.EBIRD_API_URL;
    else process.env.EBIRD_API_URL = previous.EBIRD_API_URL;
    if (previous.EBIRD_API_KEY === undefined) delete process.env.EBIRD_API_KEY;
    else process.env.EBIRD_API_KEY = previous.EBIRD_API_KEY;
  }
});

test.each([
  ['https://chepetown.example.test/wp-json/wp/v2/posts?_embed&per_page=15', 'ChepeTown'],
  ['https://chepetown.example.test/wp-json/tribe/events/v1/events?per_page=15', 'ChepeTown Tribe'],
  ['https://culturacr.example.test/wp-json/wp/v2/posts?_embed&per_page=15', 'CulturaCR'],
])('%s se consulta como feed público sin exigir API key', async (url, sourceName) => {
  const request = jest.spyOn(global, 'fetch').mockResolvedValue(Response.json([{
    id: 42,
    title: { rendered: 'Festival de prueba' },
    date: '2026-12-10T18:00:00',
    link: 'https://events.example.test/festival',
    excerpt: { rendered: 'Actividad cultural' },
  }]));

  const events = await fetchConfiguredEvents(url, sourceName);
  expect(String(request.mock.calls[0][0])).toBe(url);
  expect(request.mock.calls[0][1].headers.Authorization).toBeUndefined();
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ title: 'Festival de prueba', source_name: sourceName, start_date: '2026-12-10' });
});
