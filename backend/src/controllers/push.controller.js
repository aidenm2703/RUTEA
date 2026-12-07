function createPushController(service) {
  return {
    publicKey: async (_req, res) => {
      const key = service.publicKey();
      return key ? res.json({ status: 'active', publicKey: key }) : res.status(503).json({ status: 'not_configured' });
    },
    subscribe: async (req, res) => {
      const { endpoint, keys } = req.body || {};
      let parsed;
      try { parsed = new URL(endpoint); } catch { return res.status(400).json({ status: 'error', error: 'Endpoint de notificación inválido.' }); }
      if (parsed.protocol !== 'https:' || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string' || keys.p256dh.length > 200 || keys.auth.length > 100) return res.status(400).json({ status: 'error', error: 'Suscripción de notificación inválida.' });
      const result = await service.subscribe(req.user.id, { endpoint, keys }, String(req.get('user-agent') || '').slice(0, 300));
      return res.status(result.status === 'not_configured' ? 503 : 201).json(result);
    },
    unsubscribe: async (req, res) => {
      const endpoint = req.body?.endpoint;
      if (typeof endpoint !== 'string' || endpoint.length > 2000) return res.status(400).json({ status: 'error', error: 'Endpoint inválido.' });
      return res.json(await service.unsubscribe(req.user.id, endpoint));
    },
  };
}

module.exports = { createPushController };
