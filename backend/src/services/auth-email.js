const { createHash, randomBytes } = require('node:crypto');
const { smtpSettings, sendAccountMail } = require('./mailService');

const termsVersion = '2026-12-01';
const digest = (token) => createHash('sha256').update(token).digest('hex');

function publicOrigin() {
  return process.env.PUBLIC_APP_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:5173' : undefined);
}

function emailConfigured() {
  if (!smtpSettings() && process.env.NODE_ENV !== 'development') return false;
  try {
    const url = new URL(publicOrigin());
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname));
  } catch {
    return false;
  }
}

async function sendChallenge(database, account, purpose, lang = 'es') {
  const token = randomBytes(32).toString('base64url');
  const { rows } = await database.query(`
    insert into rutea.auth_challenges (user_id, purpose, token_hash, expires_at)
    values ($1, $2, $3, now() + $4::int * interval '1 minute')
    on conflict (user_id, purpose) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at
    where rutea.auth_challenges.expires_at <= excluded.expires_at - interval '1 minute' returning user_id
  `, [account.id, purpose, digest(token), purpose === 'verify' ? 1440 : 30]);
  if (!rows.length) return false;
  const url = new URL('/', publicOrigin());
  url.hash = new URLSearchParams({ accion: purpose, codigo: token }).toString();
  return sendAccountMail(database, account.email, purpose, url.href, undefined, lang);
}

async function consumeChallenge(database, token, purpose, passwordHash) {
  const { rows } = await database.query(`
    with consumed as (
      delete from rutea.auth_challenges
      where token_hash = $1 and purpose = $2 and expires_at > now() returning user_id
    ), invalidated as (
      delete from rutea.auth_challenges where purpose = 'verify' and $2 = 'reset'
        and user_id = (select user_id from consumed)
    )
    update rutea.users set email_verified_at = coalesce(email_verified_at, now()),
      password_hash = coalesce($3, password_hash), credential_version = credential_version + case when $3 is null then 0 else 1 end
    where id = (select user_id from consumed) returning id
  `, [digest(token), purpose, passwordHash]);
  return rows.length === 1;
}

const validChallenge = (token) => typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

module.exports = { termsVersion, emailConfigured, sendChallenge, consumeChallenge, validChallenge };
