const profileColumns = 'id, display_name, role, home_province_slug, home_canton_code';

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

async function findSessionUser(database, id, version) {
  const { rows } = await database.query(`
    select ${profileColumns} from rutea.users where id = $1 and credential_version = $2
  `, [id, version]);
  return rows[0] ?? null;
}

module.exports = { createUser, findByEmail, findCredentials, findSessionUser };
