const { createGooglePlacesRouter } = require('../src/routes/google-places.routes');
const express = require('express');
const { createPlacePhotosRouter } = require('../src/routes/place-photos.routes');

const secret = 'private-test-key';
const fetchLocal = global.fetch;
let server;
let base;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use('/search', createGooglePlacesRouter(secret));
  app.use('/places', createPlacePhotosRouter(secret));
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  base = 'http://127.0.0.1:' + server.address().port + '/places';
});
afterAll(async () => { await new Promise((resolve) => server.close(resolve)); });
afterEach(() => jest.restoreAllMocks());

const media = (name) => fetchLocal(base + '/photo?' + new URLSearchParams({ name }), {
  headers: { Accept: 'application/json' },
});
const upstream = (status, body) => new Response(JSON.stringify(body), { status });

test('rejects malformed names before contacting Google', async () => {
  const request = jest.spyOn(global, 'fetch');
  const response = await media('places/../photos/123');
  expect(response.status).toBe(400);
  expect(request).not.toHaveBeenCalled();
});
test.each([403, 429])('handles provider HTTP %i without exposing its response', async (status) => {
  jest.spyOn(global, 'fetch').mockResolvedValue(upstream(status, { error: secret }));
  const response = await media('places/A/photos/B');
  expect(response.status).toBe(status);
  expect(await response.text()).not.toContain(secret);
});
test('refreshes an expired name once and preserves attribution', async () => {
  const request = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(upstream(404, {}))
    .mockResolvedValueOnce(upstream(200, { photos: [{ name: 'places/A/photos/C', authorAttributions: [{ displayName: 'Ana' }] }] }));
  const response = await media('places/A/photos/B');
  expect(response.status).toBe(404);
  expect((await response.json()).photos[0].authorAttributions).toEqual([{ displayName: 'Ana' }]);
  expect(request).toHaveBeenCalledTimes(2);
});
test('uses a private header and rejects a media URL containing the key', async () => {
  const request = jest.spyOn(global, 'fetch').mockResolvedValue(upstream(200, {
    photoUri: 'https://lh3.googleusercontent.com/' + secret,
  }));
  const response = await media('places/A/photos/B');
  expect(request.mock.calls[0][1].headers['x-goog-api-key']).toBe(secret);
  expect(response.status).toBe(502);
  expect(await response.text()).not.toContain(secret);
});
test('redirects to a validated photo when the client requests an image', async () => {
  const url = 'https://lh3.googleusercontent.com/valid-photo';
  jest.spyOn(global, 'fetch').mockResolvedValue(upstream(200, { photoUri: url }));
  const query = new URLSearchParams({ name: 'places/A/photos/B' });
  const response = await fetchLocal(base + '/photo?' + query, { redirect: 'manual' });
  expect(response.status).toBe(302);
  expect(response.headers.get('location')).toBe(url);
  expect(response.headers.get('cache-control')).toBe('no-store');
});
test('does not re-list photos when a retried reference is also unavailable', async () => {
  const request = jest.spyOn(global, 'fetch').mockResolvedValue(upstream(404, {}));
  const query = new URLSearchParams({ name: 'places/A/photos/B', refresh: '0' });
  const response = await fetchLocal(base + '/photo?' + query);
  expect(response.status).toBe(404);
  expect(request).toHaveBeenCalledTimes(1);
});

test('falls back to the second valid reference and keeps its own credits', async () => {
  const request = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(upstream(200, { places: [{ id: 'A', photos: [
      { name: 'places/A/photos/B' },
      { name: 'places/A/photos/C', authorAttributions: [{ displayName: 'Ana' }] },
    ] }] }))
    .mockResolvedValueOnce(upstream(404, {}))
    .mockResolvedValueOnce(upstream(200, { photoUri: 'https://lh3.googleusercontent.com/photo' }));
  const response = await fetchLocal(base.replace('/places', '/search/search'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: 'Restaurantes Puntarenas' }),
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ photoReferences: 1, places: [{ photo: {
    url: 'https://lh3.googleusercontent.com/photo', authors: [{ displayName: 'Ana' }],
  } }] });
  expect(request).toHaveBeenCalledTimes(3);
});

test('checks Place Details for the same ID when search omits public photos', async () => {
  const request = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(upstream(200, { places: [{ id: 'A' }] }))
    .mockResolvedValueOnce(upstream(200, { photos: [
      { name: 'places/Other/photos/Invalid' },
      { name: 'places/A/photos/Valid', authorAttributions: [{ displayName: 'Google contributor' }] },
    ] }))
    .mockResolvedValueOnce(upstream(200, { photoUri: 'https://lh3.googleusercontent.com/photo' }));
  const response = await fetchLocal(base.replace('/places', '/search/search'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'Restaurantes San Jose', checkDetailPhotos: true }),
  });
  expect(response.status).toBe(200);
  expect(request.mock.calls[1][0].endsWith('/v1/places/A')).toBe(true);
  expect(request.mock.calls[1][1].headers['x-goog-fieldmask']).toBe('id,displayName,formattedAddress,location,photos');
  expect(request.mock.calls[2][0]).toContain('/places/A/photos/Valid/media');
  expect(await response.json()).toMatchObject({ photoReferences: 1, photoLookupFailed: false,
    places: [{ id: 'A', photo: { authors: [{ displayName: 'Google contributor' }] } }],
  });
});
