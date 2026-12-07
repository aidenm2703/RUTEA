const { validGoogleWebClientId } = require('../src/controllers/auth.controller');

test('accepts OAuth Client IDs for web applications', () => {
  expect(validGoogleWebClientId('123456789012-abc_DEF.apps.googleusercontent.com')).toBe(true);
  expect(validGoogleWebClientId(' 123456789012-abc.apps.googleusercontent.com ')).toBe(true);
});

test('rejects API keys, secrets and malformed client IDs', () => {
  expect(validGoogleWebClientId('AIzaSyExampleMapsApiKey')).toBe(false);
  expect(validGoogleWebClientId('not-a-web-client.apps.googleusercontent.com')).toBe(false);
  expect(validGoogleWebClientId('')).toBe(false);
});
