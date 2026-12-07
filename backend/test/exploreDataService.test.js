const { createExploreDataService } = require('../src/services/exploreDataService');
const { clearMemoryCache } = require('../src/services/externalCache');

describe('explore data integrations', () => {
  const originalFetch = global.fetch;
  const envNames = ['NAGER_DATE_API_URL', 'WIKIVOYAGE_API_URL', 'WIKIPEDIA_API_URL', 'WIKIMEDIA_USER_AGENT', 'IUCN_API_TOKEN', 'PROTECTED_PLANET_API_KEY', 'XENO_CANTO_API_KEY'];
  const originalEnv = Object.fromEntries(envNames.map((name) => [name, process.env[name]]));
  beforeEach(() => { clearMemoryCache(); global.fetch = jest.fn(); });
  afterAll(() => {
    global.fetch = originalFetch;
    envNames.forEach((name) => { if (originalEnv[name] === undefined) delete process.env[name]; else process.env[name] = originalEnv[name]; });
  });
  const response = (body, ok = true) => ({ ok, status: ok ? 200 : 503, json: async () => body });

  test('Nager holidays are cached by year', async () => {
    global.fetch.mockResolvedValue(response([{ date: '2026-01-01', localName: 'Año Nuevo', types: ['Public'] }]));
    const service = createExploreDataService(null);
    expect((await service.holidays(2026)).holidays).toHaveLength(1);
    expect((await service.holidays(2026)).cached).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('NASA events are restricted to Costa Rica', async () => {
    global.fetch.mockResolvedValue(response({ events: [{ id: 'cr', title: 'Evento', categories: [{ title: 'Flood' }], geometry: [{ date: '2026-01-01', coordinates: [-84, 10] }] }, { id: 'out', geometry: [{ coordinates: [-70, 0] }] }] }));
    const result = await createExploreDataService(null).naturalEvents(10);
    expect(result.events.map((event) => event.id)).toEqual(['cr']);
  });

  test('configured source URLs and Wikimedia User-Agent are used', async () => {
    process.env.NAGER_DATE_API_URL = 'https://holidays.example/v3';
    process.env.WIKIVOYAGE_API_URL = 'https://voyage.example/rest';
    process.env.WIKIPEDIA_API_URL = 'https://wiki.example/rest';
    process.env.WIKIMEDIA_USER_AGENT = 'RUTEA-test/1.0';
    global.fetch.mockResolvedValueOnce(response([])).mockResolvedValueOnce(response({ extract: 'Guía', title: 'Monteverde' }));
    const service = createExploreDataService(null);
    await service.holidays(2026);
    await service.destinationGuide('Monteverde');
    expect(global.fetch.mock.calls[0][0]).toBe('https://holidays.example/v3/PublicHolidays/2026/CR');
    expect(global.fetch.mock.calls[1][0]).toBe('https://voyage.example/rest/page/summary/Monteverde');
    expect(global.fetch.mock.calls[1][1].headers['User-Agent']).toBe('RUTEA-test/1.0');
  });

  test('nearby services are normalized and empty type lists safely return no rows', async () => {
    global.fetch.mockResolvedValue(response({ elements: [{ type: 'node', id: 1, lat: 9.9, lon: -84, tags: { amenity: 'fuel', name: 'Estación' } }] }));
    const service = createExploreDataService(null);
    const result = await service.nearbyServices({ lat: 9.9, lng: -84, types: ['fuel'] });
    expect(result.services[0]).toMatchObject({ name: 'Estación', type: 'fuel', lat: 9.9 });
    expect((await service.nearbyServices({ lat: 9.9, lng: -84, types: [] })).status).toBe('empty');
  });

  test('IUCN, Protected Planet and Xeno-canto return credited results when configured', async () => {
    process.env.IUCN_API_TOKEN = 'test-token';
    process.env.PROTECTED_PLANET_API_KEY = 'test-token';
    process.env.XENO_CANTO_API_KEY = 'test-token';
    global.fetch.mockResolvedValueOnce(response({ assessments: [{ category: 'VU' }] }))
      .mockResolvedValueOnce(response({ protected_areas: [{ site_id: 2, name: 'Área', designation: 'Parque' }] }))
      .mockResolvedValueOnce(response({ recordings: [{ id: 'xc1', file: '//audio.example/bird.mp3', rec: 'Autora', lic: 'CC BY', type: 'song', q: 'A' }] }));
    const service = createExploreDataService(null);
    expect((await service.conservationStatus('Turdus grayi')).assessments).toHaveLength(1);
    expect((await service.protectedAreas({})).areas[0].name).toBe('Área');
    expect((await service.birdSounds('Turdus grayi')).recordings[0]).toMatchObject({ author: 'Autora', license: 'CC BY', audioUrl: 'https://audio.example/bird.mp3' });
  });

  test('guide returns empty fallback and sun calculates without a provider', async () => {
    global.fetch.mockResolvedValue(response({ query: { pages: {} } }));
    const service = createExploreDataService(null);
    expect((await service.destinationGuide('Monteverde')).status).toBe('empty');
    expect(service.sun({ lat: 10, lng: -84, date: '2026-06-01' }).sunrise).toMatch(/^\d{2}:\d{2}$/);
  });

  test('optional conservation, protected areas and sounds degrade cleanly', async () => {
    delete process.env.IUCN_API_TOKEN; delete process.env.PROTECTED_PLANET_API_KEY; delete process.env.XENO_CANTO_API_KEY;
    const service = createExploreDataService(null);
    expect((await service.conservationStatus('Turdus grayi')).status).toBe('not_configured');
    expect((await service.protectedAreas({})).status).toBe('not_configured');
    expect((await service.birdSounds('Turdus grayi')).status).toBe('not_configured');
  });

  test('upstream errors are surfaced for the error fallback layer', async () => {
    global.fetch.mockResolvedValue(response({}, false));
    await expect(createExploreDataService(null).holidays(2026)).rejects.toThrow('Upstream 503');
  });
});
