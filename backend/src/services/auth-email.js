const { createHash, randomBytes } = require('node:crypto');
const { notifyWorkflow } = require('./automation');

const termsVersion = '2026-12-01';
const digest = (token) => createHash('sha256').update(token).digest('hex');

function emailConfigured() {
  if (!process.env.N8N_WELCOME_WEBHOOK || (process.env.N8N_RUTEA_SECRET?.length ?? 0) < 32) return false;
  try {
    const url = new URL(process.env.PUBLIC_APP_URL);
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname));
  } catch {
    return false;
  }
}

async function sendChallenge(database, account, purpose) {
  const token = randomBytes(32).toString('base64url');
  await database.query(`
    insert into rutea.auth_challenges (user_id, purpose, token_hash, expires_at)
    values ($1, $2, $3, now() + interval '30 minutes')
    on conflict (user_id, purpose) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at
  `, [account.id, purpose, digest(token)]);
  const url = new URL('/', process.env.PUBLIC_APP_URL);
  url.hash = new URLSearchParams({ accion: purpose, codigo: token }).toString();
  return notifyWorkflow(process.env.N8N_WELCOME_WEBHOOK, { email: account.email, type: purpose, link: url.href });
}

async function consumeChallenge(database, token, purpose, passwordHash) {
  const { rows } = await database.query(`
    with consumed as (
      delete from rutea.auth_challenges
      where token_hash = $1 and purpose = $2 and expires_at > now() returning user_id
    )
    update rutea.users set email_verified_at = coalesce(email_verified_at, now()),
      password_hash = coalesce($3, password_hash), credential_version = credential_version + case when $3 is null then 0 else 1 end
    where id = (select user_id from consumed) returning id
  `, [digest(token), purpose, passwordHash]);
  return rows.length === 1;
}

const validChallenge = (token) => typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

module.exports = { termsVersion, emailConfigured, sendChallenge, consumeChallenge, validChallenge };
