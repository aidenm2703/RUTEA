jest.mock('../src/models/push.model', () => ({
  saveSubscription: jest.fn().mockResolvedValue({ endpoint: 'https://push.example/endpoint' }),
  removeSubscription: jest.fn().mockResolvedValue(true),
  listSubscriptions: jest.fn().mockResolvedValue([{ endpoint: 'https://push.example/endpoint', p256dh: 'p', auth: 'a' }]),
  removeEndpoint: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('web-push', () => ({ setVapidDetails: jest.fn(), sendNotification: jest.fn().mockResolvedValue(undefined) }));

const webpush = require('web-push');
const model = require('../src/models/push.model');
const { createPushService } = require('../src/services/pushService');

const names = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'];
const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
beforeEach(() => { process.env.VAPID_PUBLIC_KEY = 'public'; process.env.VAPID_PRIVATE_KEY = 'private'; process.env.VAPID_SUBJECT = 'mailto:test@example.com'; jest.clearAllMocks(); });
afterAll(() => names.forEach((name) => { if (previous[name] === undefined) delete process.env[name]; else process.env[name] = previous[name]; }));

test('stores a subscription and returns its active state', async () => {
  const service = createPushService({});
  await expect(service.subscribe('user-id', { endpoint: 'https://push.example/endpoint', keys: { p256dh: 'p', auth: 'a' } }, 'browser'))
    .resolves.toEqual({ status: 'active', endpoint: 'https://push.example/endpoint' });
  expect(model.saveSubscription).toHaveBeenCalledTimes(1);
});

test('sends push and prunes a subscription gone upstream', async () => {
  const service = createPushService({});
  await expect(service.sendToUser('user-id', { title: 'RUTEA' })).resolves.toMatchObject({ status: 'active', sent: 1 });
  webpush.sendNotification.mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }));
  await expect(service.sendToUser('user-id', { title: 'RUTEA' })).resolves.toMatchObject({ failed: 1 });
  expect(model.removeEndpoint).toHaveBeenCalledWith(expect.anything(), 'https://push.example/endpoint');
});

test('does not throw at startup or send when VAPID is missing', async () => {
  delete process.env.VAPID_PRIVATE_KEY;
  const service = createPushService(null);
  expect(service.configured).toBe(false);
  await expect(service.sendToUser('user-id', {})).resolves.toEqual({ status: 'not_configured', sent: 0 });
});
