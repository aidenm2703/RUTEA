const webpush = require('web-push');
const model = require('../models/push.model');

function createPushService(database) {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || '';
  const subject = process.env.VAPID_SUBJECT?.trim() || '';
  let configured = Boolean(publicKey && privateKey && subject);
  if (configured) {
    try { webpush.setVapidDetails(subject, publicKey, privateKey); }
    catch { configured = false; }
  }

  return {
    publicKey: () => configured ? publicKey : null,
    configured,
    async subscribe(userId, subscription, userAgent) {
      if (!configured) return { status: 'not_configured' };
      const saved = await model.saveSubscription(database, userId, subscription, userAgent);
      return { status: 'active', endpoint: saved?.endpoint };
    },
    async unsubscribe(userId, endpoint) {
      return { status: await model.removeSubscription(database, userId, endpoint) ? 'deleted' : 'empty' };
    },
    async sendToUser(userId, payload) {
      if (!configured) return { status: 'not_configured', sent: 0 };
      const subscriptions = await model.listSubscriptions(database, userId);
      const results = await Promise.allSettled(subscriptions.map(async (row) => {
        try {
          await webpush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, JSON.stringify(payload), { TTL: 60 * 60 });
          return true;
        } catch (error) {
          if ([404, 410].includes(error.statusCode)) await model.removeEndpoint(database, row.endpoint);
          throw error;
        }
      }));
      return { status: 'active', sent: results.filter((result) => result.status === 'fulfilled').length, failed: results.filter((result) => result.status === 'rejected').length };
    },
  };
}

module.exports = { createPushService };
