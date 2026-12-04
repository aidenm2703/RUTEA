const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));

const { verifyGoogleCredential } = require('../src/services/googleIdentityService');

beforeEach(() => { mockVerifyIdToken.mockReset().mockResolvedValue({ getPayload: () => ({ sub: 'google-sub', email: 'TEST@gmail.com', email_verified: true, name: 'Test User' }) }); });

test('verifies audience server-side and returns only trusted account fields', async () => {
  const profile = await verifyGoogleCredential('id-token', 'public-client-id');
  expect(mockVerifyIdToken).toHaveBeenCalledWith({ idToken: 'id-token', audience: 'public-client-id' });
  expect(profile).toEqual({ sub: 'google-sub', email: 'test@gmail.com', name: 'Test User' });
});

test('rejects tokens unless Google verifies the email', async () => {
  mockVerifyIdToken.mockResolvedValueOnce({ getPayload: () => ({ sub: 'x', email: 'x@example.com', email_verified: false }) });
  await expect(verifyGoogleCredential('id-token', 'public-client-id')).rejects.toThrow('correo verificado');
});
