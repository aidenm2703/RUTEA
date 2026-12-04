const { createExploreDataService } = require('../src/services/exploreDataService');
const { clearMemoryCache } = require('../src/services/externalCache');

describe('explore data integrations', () => {
  const originalFetch = global.fetch;
  beforeEach(() => { clearMemoryCache(); global.fetch = jest.fn(); });
  afterAll(() => { global.fetch = originalFetch; });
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
