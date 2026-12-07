async function saveSubscription(database, userId, subscription, userAgent) {
  const { rows } = await database.query(`
    insert into rutea.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
    values ($1, $2, $3, $4, $5)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh,
      auth = excluded.auth, user_agent = excluded.user_agent
    returning endpoint
  `, [userId, subscription.endpoint, subscription.keys.p256dh, subscription.keys.auth, userAgent || null]);
  return rows[0] ?? null;
}

async function removeSubscription(database, userId, endpoint) {
  const { rowCount } = await database.query('delete from rutea.push_subscriptions where user_id = $1 and endpoint = $2', [userId, endpoint]);
  return rowCount > 0;
}

async function listSubscriptions(database, userId) {
  const { rows } = await database.query('select endpoint, p256dh, auth from rutea.push_subscriptions where user_id = $1', [userId]);
  return rows;
}

async function removeEndpoint(database, endpoint) {
  await database.query('delete from rutea.push_subscriptions where endpoint = $1', [endpoint]);
}

module.exports = { saveSubscription, removeSubscription, listSubscriptions, removeEndpoint };
