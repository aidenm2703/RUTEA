const clientsByUser = new Map();

function registerRealtimeClient(userId, response) {
  let set = clientsByUser.get(userId);
  if (!set) {
    set = new Set();
    clientsByUser.set(userId, set);
  }
  set.add(response);
  return () => {
    const current = clientsByUser.get(userId);
    if (!current) return;
    current.delete(response);
    if (current.size === 0) clientsByUser.delete(userId);
  };
}

function broadcastRealtimeEvent(eventName, payload, targetUserIds = null) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  const targets = targetUserIds
    ? [...new Set(targetUserIds)].map((id) => clientsByUser.get(id)).filter(Boolean)
    : [...clientsByUser.values()];
  for (const set of targets) {
    for (const res of set) {
      try {
        res.write(frame);
      } catch {
        // Ignore broken sockets; close handler cleans up.
      }
    }
  }
}

async function getAccountVisibility(database, userId) {
  const { rows: [prefs] } = await database.query(
    'select passport_visibility from rutea.user_preferences where user_id = $1',
    [userId],
  ).catch(() => ({ rows: [] }));
  return prefs?.passport_visibility === 'public' ? 'public' : 'private';
}

function postVisibilityForAccount(accountVisibility) {
  return accountVisibility === 'public' ? 'public' : 'friends';
}

async function syncUserPostsVisibility(database, userId, accountVisibility) {
  const targetVisibility = postVisibilityForAccount(accountVisibility);
  await Promise.all([
    database.query(
      'update rutea.community_photos set visibility = $2 where user_id = $1',
      [userId, targetVisibility],
    ).catch(() => {}),
    database.query(
      'update rutea.shared_routes set visibility = $2 where user_id = $1',
      [userId, targetVisibility],
    ).catch(() => {}),
  ]);
  broadcastRealtimeEvent('feed_updated', { reason: 'visibility_changed', userId, visibility: targetVisibility });
  return targetVisibility;
}

async function createNotification(database, {
  userId,
  actorId = null,
  category = 'interaccion',
  type = 'activity',
  title,
  body,
  targetType = null,
  targetId = null,
}) {
  if (!userId || (actorId && userId === actorId)) return null;
  const { rows: [created] } = await database.query(`
    insert into rutea.user_notifications (user_id, actor_id, category, type, title, body, target_type, target_id)
    values ($1, $2, $3, $4, $5, $6, $7, $8)
    returning id, user_id, actor_id, category, type, title, body, target_type, target_id, is_read, created_at
  `, [userId, actorId, category, type, title, body, targetType, targetId]).catch(() => ({ rows: [] }));

  if (created) {
    broadcastRealtimeEvent('notification', { notification: created }, [userId]);
  }
  return created ?? null;
}

const DEFAULT_PLATFORM_NOTIFICATIONS = [
  {
    type: 'rutea_aviso_bienvenida_2026',
    category: 'aviso',
    title: 'Bienvenido al centro de notificaciones de RUTEA',
    body: 'Aquí verás en tiempo real los me gusta, solicitudes de amistad, eventos culturales de Costa Rica y avisos importantes de la plataforma.',
    targetType: 'view',
    targetId: 'comunidad',
  },
  {
    type: 'rutea_evento_temporada_verde',
    category: 'evento',
    title: 'Temporada de avistamiento y ferias locales',
    body: 'Explorá la agenda cultural del MCJ y los parques nacionales con clima en vivo antes de armar tu próxima escapada.',
    targetType: 'view',
    targetId: 'explorar',
  },
  {
    type: 'rutea_aviso_visibilidad_perfil',
    category: 'aviso',
    title: 'Sincronización automática de privacidad',
    body: 'Tus publicaciones siguen la visibilidad de tu cuenta: los perfiles públicos comparten con toda la comunidad y los privados solo con tu círculo.',
    targetType: 'view',
    targetId: 'ajustes',
  },
];

async function ensurePlatformNotifications(database, userId) {
  const { rows } = await database.query(
    `select type from rutea.user_notifications where user_id = $1 and category in ('evento', 'aviso')`,
    [userId],
  ).catch(() => ({ rows: [] }));
  const existing = new Set(rows.map((r) => r.type));
  for (const item of DEFAULT_PLATFORM_NOTIFICATIONS) {
    if (existing.has(item.type)) continue;
    await database.query(`
      insert into rutea.user_notifications (user_id, actor_id, category, type, title, body, target_type, target_id)
      values ($1, null, $2, $3, $4, $5, $6, $7)
    `, [userId, item.category, item.type, item.title, item.body, item.targetType, item.targetId]).catch(() => {});
  }
}

module.exports = {
  registerRealtimeClient,
  broadcastRealtimeEvent,
  getAccountVisibility,
  postVisibilityForAccount,
  syncUserPostsVisibility,
  createNotification,
  ensurePlatformNotifications,
};
