const model = require('../models/admin.model');

const uuid = (value) => /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
const slug = (value) => typeof value === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(value);
const text = (value, min, max) => typeof value === 'string' && value.trim().length >= min && value.length <= max;
const exportColumns = {
  places: ['slug','name','province_slug','canton_code','category','subtype','address','latitude','longitude','reviewed_on','evidence_kind'],
  glossary: ['slug','expression','language','province_slug','usage_notes','source_url','reviewed_on'],
  badges: ['slug','name','metric','threshold'],
  stamps: ['slug','title','description','collection','rarity','condition_type','condition_key','threshold','is_secret'],
  events: ['slug','title','category','province_slug','venue','address','start_date','end_date','is_free','source_name','source_url'],
};

function createAdminController(database) {
  const audit = (req, action, entity, entityId, metadata) => model.logAdminAction(database, req.user.id, action, entity, entityId, metadata);
  return {
    overview: async (_req, res) => res.json(await model.overview(database)),
    analytics: async (_req, res) => res.json(await model.analytics(database)),
    quality: async (_req, res) => res.json(await model.catalogQuality(database)),
    communityQueue: async (_req, res) => res.json(await model.listCommunityQueue(database)),
    moderateCommunity: async (req, res) => {
      const statuses = { route: ['aprobada','oculta'], photo: ['aprobada','oculta'], correction: ['aprobada','rechazada'], claim: ['aprobada','rechazada'] };
      if (!uuid(req.params.id) || !statuses[req.params.kind]?.includes(req.body?.status)) return res.status(400).json({ error: 'Tipo de contenido o decisión inválidos.' });
      const item = await model.moderateCommunityItem(database, req.params.kind, req.params.id, req.body.status, req.user.id);
      if (!item) return res.status(404).json({ error: 'El contenido ya fue revisado o no existe.' });
      await audit(req, 'moderar', `comunidad_${req.params.kind}`, item.id, { status: item.status });
      return res.json(item);
    },
    trips: async (req, res) => res.json(await model.listTrips(database, req.query.q)),
    updateTrip: async (req, res) => {
      const { title, startDate, endDate } = req.body ?? {};
      if (!uuid(req.params.id) || !text(title, 2, 120) || !/^\d{4}-\d{2}-\d{2}$/.test(startDate ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(endDate ?? '') || endDate < startDate) {
        return res.status(400).json({ error: 'Revisa el título y las fechas del viaje.' });
      }
      const trip = await model.updateTrip(database, req.params.id, { title: title.trim(), startDate, endDate });
      if (!trip) return res.status(404).json({ error: 'No se encontró el viaje.' });
      await audit(req, 'actualizar', 'viaje', trip.id, { title: trip.title });
      return res.json(trip);
    },
    deleteTrip: async (req, res) => {
      if (!uuid(req.params.id)) return res.status(400).json({ error: 'Identificador de viaje inválido.' });
      const trip = await model.deleteTrip(database, req.params.id);
      if (!trip) return res.status(404).json({ error: 'No se encontró el viaje.' });
      await audit(req, 'eliminar', 'viaje', trip.id, { title: trip.title });
      return res.json({ deleted: true });
    },
    exportCollection: async (req, res) => {
      const rows = await model.exportCollection(database, req.params.collection);
      const columns = exportColumns[req.params.collection];
      const cell = (value) => {
        let textValue = value == null ? '' : Array.isArray(value) ? value.join('|') : String(value);
        if (typeof value === 'string' && /^[=+\-@\t\r]/.test(textValue)) textValue = `'${textValue}`;
        return `"${textValue.replaceAll('"', '""')}"`;
      };
      const csv = `\uFEFF${[columns.map(cell).join(','), ...rows.map((row) => columns.map((column) => cell(row[column])).join(','))].join('\r\n')}`;
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', `attachment; filename="rutea-${req.params.collection}.csv"`);
      return res.send(csv);
    },
    users: async (req, res) => res.json(await model.listUsers(database, req.query.q)),
    updateUser: async (req, res) => {
      const { role, displayName } = req.body ?? {};
      if (!uuid(req.params.id) || !model.roles.has(role) || !text(displayName, 1, 80)) return res.status(400).json({ error: 'Revisa el usuario, nombre y rol.' });
      if (req.params.id === req.user.id && role !== 'admin') return res.status(400).json({ error: 'No puedes quitarte tu propio rol administrador.' });
      const item = await model.updateUser(database, req.params.id, { role, displayName: displayName.trim() });
      if (!item) return res.status(404).json({ error: 'No se encontró el usuario.' });
      await audit(req, 'actualizar', 'usuario', item.id, { role });
      return res.json(item);
    },
    deleteUser: async (req, res) => {
      if (!uuid(req.params.id)) return res.status(400).json({ error: 'Identificador de usuario inválido.' });
      if (req.params.id === req.user.id) return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta desde este panel.' });
      const item = await model.deleteUser(database, req.params.id);
      if (!item) return res.status(404).json({ error: 'No se encontró el usuario.' });
      await audit(req, 'eliminar', 'usuario', item.id, { email: item.email });
      return res.json({ deleted: true });
    },
    listCollection: async (req, res) => res.json(await model.listCollection(database, req.params.collection, req.query.q)),
    createCollection: async (req, res) => {
      const item = req.body ?? {};
      if (!slug(item.slug)) return res.status(400).json({ error: 'El identificador debe usar minúsculas, números y guiones.' });
      if (req.params.collection === 'places' && (!text(item.name, 2, 160) || !text(item.province_slug, 2, 80) || !text(item.visit_notes, 2, 2000))) return res.status(400).json({ error: 'Completa nombre, provincia y descripción del lugar.' });
      if (req.params.collection === 'glossary' && (!text(item.expression, 2, 120) || !text(item.usage_notes, 2, 1200) || !text(item.source_url, 8, 500))) return res.status(400).json({ error: 'Completa término, descripción y URL de fuente.' });
      if (req.params.collection === 'badges' && (!text(item.name, 2, 100) || !['places', 'cantons', 'provinces'].includes(item.metric) || !Number.isInteger(Number(item.threshold)) || Number(item.threshold) < 1)) return res.status(400).json({ error: 'Completa nombre, métrica y umbral válido.' });
      if (req.params.collection === 'stamps' && (!text(item.title, 2, 100) || !text(item.description, 2, 500) || !text(item.collection, 2, 60) || !text(item.condition_type, 2, 60))) return res.status(400).json({ error: 'Completa título, descripción, colección y condición.' });
      if (req.params.collection === 'events' && (!text(item.title, 2, 180) || !text(item.venue, 2, 180) || !text(item.description, 2, 2000) || !text(item.source_url, 8, 500))) return res.status(400).json({ error: 'Completa título, sede, descripción y fuente del evento.' });
      const created = await model.createCollectionItem(database, req.params.collection, item);
      await audit(req, 'crear', req.params.collection, created.slug, { slug: created.slug });
      return res.status(201).json(created);
    },
    updateCollection: async (req, res) => {
      if (!slug(req.params.id)) return res.status(400).json({ error: 'Identificador inválido.' });
      const item = await model.updateCollectionItem(database, req.params.collection, req.params.id, req.body ?? {});
      if (!item) return res.status(404).json({ error: 'No se encontró el registro.' });
      await audit(req, 'actualizar', req.params.collection, req.params.id, { fields: Object.keys(req.body ?? {}) });
      return res.json(item);
    },
    deleteCollection: async (req, res) => {
      if (!slug(req.params.id)) return res.status(400).json({ error: 'Identificador inválido.' });
      const item = await model.deleteCollectionItem(database, req.params.collection, req.params.id);
      if (!item) return res.status(404).json({ error: 'No se encontró el registro.' });
      await audit(req, 'eliminar', req.params.collection, req.params.id, {});
      return res.json({ deleted: true });
    },
    reviews: async (req, res) => res.json(await model.listReviews(database, req.query.status ?? '')),
    moderateReview: async (req, res) => {
      if (!uuid(req.params.id) || !['pendiente', 'aprobada', 'oculta'].includes(req.body?.status)
        || (req.body.moderationNote != null && !text(req.body.moderationNote, 0, 500))) return res.status(400).json({ error: 'Estado o nota de moderación inválidos.' });
      const item = await model.moderateReview(database, req.params.id, req.body.status, req.body.moderationNote);
      if (!item) return res.status(404).json({ error: 'No se encontró la reseña.' });
      await audit(req, 'moderar', 'reseña', item.id, { status: item.status });
      return res.json(item);
    },
    deleteReview: async (req, res) => {
      if (!uuid(req.params.id)) return res.status(400).json({ error: 'Identificador de reseña inválido.' });
      const item = await model.deleteReview(database, req.params.id);
      if (!item) return res.status(404).json({ error: 'No se encontró la reseña.' });
      await audit(req, 'eliminar', 'reseña', item.id, {});
      return res.json({ deleted: true });
    },
    integrationLogs: async (_req, res) => res.json(await model.listIntegrationLogs(database)),
    actionLogs: async (_req, res) => res.json(await model.listAdminActions(database)),
  };
}

module.exports = { createAdminController };
