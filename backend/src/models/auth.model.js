const profileColumns = 'id, display_name, role, home_province_slug, home_canton_code, avatar_url, banner_url, banner_caption, bio';

async function createUser(database, { name, email, passwordHash, termsVersion }) {
  const { rows } = await database.query(`
    insert into rutea.users (display_name, email, password_hash, terms_version, terms_accepted_at)
    values ($1, $2, $3, $4, now()) on conflict (email) do nothing returning id, email
  `, [name, email, passwordHash, termsVersion]);
  return rows[0] ?? null;
}

async function findByEmail(database, email) {
  const { rows } = await database.query('select id, email, email_verified_at from rutea.users where email = $1', [email]);
  return rows[0] ?? null;
}

async function findCredentials(database, email) {
  const { rows } = await database.query(`
    select ${profileColumns}, password_hash, email_verified_at, credential_version
    from rutea.users where email = $1
  `, [email]);
  return rows[0] ?? null;
}

async function findGoogleUser(database, sub, email) {
  const { rows } = await database.query(`
    select ${profileColumns}, email, email_verified_at, credential_version, google_sub, terms_accepted_at
    from rutea.users where google_sub = $1 or email = $2
    order by coalesce(google_sub = $1, false) desc limit 1
  `, [sub, email]);
  return rows[0] ?? null;
}

async function createGoogleUser(database, { sub, email, name, termsVersion }) {
  const { rows } = await database.query(`
    insert into rutea.users (display_name, email, password_hash, google_sub, auth_provider, email_verified_at, terms_version, terms_accepted_at)
    values ($1, $2, null, $3, 'google', now(), $4, now())
    on conflict (email) do nothing returning ${profileColumns}, email, email_verified_at, credential_version, google_sub, terms_accepted_at
  `, [name, email, sub, termsVersion]);
  return rows[0] ?? null;
}

async function linkGoogleUser(database, { id, sub }) {
  const { rows } = await database.query(`
    update rutea.users set google_sub = $2, auth_provider = 'google', email_verified_at = coalesce(email_verified_at, now())
    where id = $1 and (google_sub is null or google_sub = $2)
    returning ${profileColumns}, email, email_verified_at, credential_version, google_sub, terms_accepted_at
  `, [id, sub]);
  return rows[0] ?? null;
}

async function promoteAllowlistedAdmin(database, email) {
  const { rows } = await database.query(`
    update rutea.users set role = 'admin'
    where lower(email) = lower($1) and role <> 'admin'
    returning ${profileColumns}
  `, [email]);
  if (rows[0]) return rows[0];
  const existing = await database.query(`select ${profileColumns}, email, email_verified_at, credential_version
    from rutea.users where lower(email) = lower($1)`, [email]);
  return existing.rows[0] ?? null;
}

async function findSessionUser(database, id, version) {
  const { rows } = await database.query(`
    select ${profileColumns} from rutea.users where id = $1 and credential_version = $2
  `, [id, version]);
  return rows[0] ?? null;
}

async function revokeSessions(database, id) {
  const { rowCount } = await database.query(`
    update rutea.users set credential_version = credential_version + 1 where id = $1
  `, [id]);
  return rowCount > 0;
}

module.exports = { createUser, findByEmail, findCredentials, findSessionUser, findGoogleUser, createGoogleUser, linkGoogleUser, promoteAllowlistedAdmin, revokeSessions };
