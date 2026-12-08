const webpush = require('web-push');
const model = require('../models/push.model');

const PUSH_TEMPLATES = {
  friend_request: {
    es: (p) => ({ title: 'Nueva solicitud de amistad', body: `${p.name || 'Un viajero'} quiere conectar contigo en RUTEA.` }),
    en: (p) => ({ title: 'New friend request', body: `${p.name || 'A traveler'} wants to connect with you on RUTEA.` }),
    fr: (p) => ({ title: "Nouvelle demande d'ami", body: `${p.name || 'Un voyageur'} souhaite se connecter avec vous sur RUTEA.` }),
    de: (p) => ({ title: 'Neue Freundschaftsanfrage', body: `${p.name || 'Ein Reisender'} möchte sich mit dir auf RUTEA vernetzen.` }),
    pt: (p) => ({ title: 'Novo pedido de amizade', body: `${p.name || 'Um viajante'} quer se conectar com você no RUTEA.` }),
    it: (p) => ({ title: 'Nuova richiesta di amicizia', body: `${p.name || 'Un viaggiatore'} vuole connettersi con te su RUTEA.` }),
  },
  trip_reminder: {
    es: (p) => ({ title: 'Recordatorio de viaje', body: `Tu viaje "${p.title || 'RUTEA'}" está próximo.` }),
    en: (p) => ({ title: 'Trip reminder', body: `Your trip "${p.title || 'RUTEA'}" is coming up.` }),
    fr: (p) => ({ title: 'Rappel de voyage', body: `Votre voyage « ${p.title || 'RUTEA'} » approche.` }),
    de: (p) => ({ title: 'Reiseerinnerung', body: `Deine Reise „${p.title || 'RUTEA'}“ steht bevor.` }),
    pt: (p) => ({ title: 'Lembrete de viagem', body: `Sua viagem "${p.title || 'RUTEA'}" está chegando.` }),
    it: (p) => ({ title: 'Promemoria di viaggio', body: `Il tuo viaggio "${p.title || 'RUTEA'}" si avvicina.` }),
  },
};

function localizedPushPayload(type, lang = 'es', params = {}) {
  const templates = PUSH_TEMPLATES[type];
  if (!templates) return { title: 'RUTEA', body: params.body || '' };
  const fn = templates[lang] || templates.es;
  return { ...fn(params), url: params.url || '/' };
}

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
    localizedPushPayload,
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

module.exports = { createPushService, localizedPushPayload };
