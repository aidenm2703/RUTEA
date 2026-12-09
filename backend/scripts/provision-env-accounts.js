const bcrypt = require('bcrypt');
const { createDatabase } = require('../src/config/database');
const { loadEnv } = require('../src/config/loadEnv');
const { termsVersion } = require('../src/services/auth-email');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function configuredAccounts(env = process.env) {
  const allowlistedAdminEmails = [...new Set(String(env.RUTEA_ADMIN_EMAILS || '')
    .split(',').map((email) => email.trim().toLowerCase()).filter(Boolean))];
  const bootstrapAdminEmail = String(env.RUTEA_ADMIN_EMAIL || '').trim().toLowerCase()
    || (allowlistedAdminEmails.length === 1 ? allowlistedAdminEmails[0] : '');
  if (!bootstrapAdminEmail && allowlistedAdminEmails.length > 1) {
    throw new Error('Define RUTEA_ADMIN_EMAIL con el correo admin asociado a RUTEA_ADMIN_PASSWORD; RUTEA_ADMIN_EMAILS contiene varios correos.');
  }
  const accounts = [
    { role: 'admin', displayName: 'Administrador RUTEA', email: bootstrapAdminEmail, password: env.RUTEA_ADMIN_PASSWORD },
    { role: 'traveler', displayName: 'Usuario RUTEA', email: env.RUTEA_USUARIO_EMAIL, password: env.RUTEA_USUARIO_PASSWORD },
  ].map((account) => ({ ...account, email: String(account.email || '').trim().toLowerCase() }));

  for (const account of accounts) {
    if (!EMAIL_RE.test(account.email) || account.email.length > 254) {
      throw new Error(`Configura un correo válido para RUTEA_${account.role === 'admin' ? 'ADMIN' : 'USUARIO'}_EMAIL.`);
    }
    const minimumBytes = account.role === 'admin' ? 16 : 12;
    if (typeof account.password !== 'string' || Buffer.byteLength(account.password) < minimumBytes || Buffer.byteLength(account.password) > 72) {
      throw new Error(`La contraseña de RUTEA_${account.role === 'admin' ? 'ADMIN' : 'USUARIO'}_PASSWORD debe tener entre ${minimumBytes} y 72 bytes.`);
    }
    if (account.password.toLowerCase() === account.email) {
      throw new Error(`La contraseña de ${account.role} no puede ser igual al correo.`);
    }
    const emailName = account.email.split('@')[0];
    if (emailName.length >= 3 && account.password.toLowerCase().includes(emailName)) {
      throw new Error(`La contraseña de ${account.role} no debe incluir el nombre del correo.`);
    }
  }
  if (accounts[0].email === accounts[1].email) throw new Error('El correo de administrador y el de usuario deben ser distintos.');
  return accounts;
}

async function provisionAccounts(database, accounts, { requireEmailVerification = false } = {}) {
  const client = await database.connect();
  try {
    await client.query('begin');
    const results = [];
    for (const account of accounts) {
      const passwordHash = await bcrypt.hash(account.password, 12);
      const { rows: [saved] } = await client.query(`
        insert into rutea.users (
          display_name, email, password_hash, role, email_verified_at, terms_version, terms_accepted_at
        ) values ($1, $2, $3, $4, case when $5::boolean then null else now() end, $6, now())
        on conflict (email) do update set
          password_hash = excluded.password_hash,
          role = excluded.role,
          email_verified_at = coalesce(rutea.users.email_verified_at, excluded.email_verified_at),
          credential_version = rutea.users.credential_version + 1
        returning email, role
      `, [account.displayName, account.email, passwordHash, account.role, requireEmailVerification, termsVersion]);
      if (!saved) throw new Error(`No se pudo guardar la cuenta ${account.email}.`);
      results.push({ email: saved.email, role: saved.role });
    }
    await client.query('commit');
    return results;
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  loadEnv();
  const accounts = configuredAccounts();
  const apply = process.argv.includes('--apply');
  if (!apply) {
    console.log('Validación correcta. Cuentas que se crearían/actualizarían:');
    for (const account of accounts) console.log(`- ${account.email} (${account.role})`);
    console.log('Para escribir los hashes y roles en la base de datos, vuelve a ejecutar con --apply. No se muestran contraseñas.');
    return;
  }

  const database = createDatabase();
  try {
    const results = await provisionAccounts(database, accounts, {
      requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
    });
    for (const account of results) console.log(`Cuenta configurada: ${account.email} (${account.role})`);
    console.log('Las sesiones previas de estas cuentas fueron revocadas. Retira las variables *_PASSWORD de Render cuando verifiques el acceso.');
  } finally {
    await database.end();
  }
}

if (require.main === module) main().catch((error) => {
  console.error('No se pudieron provisionar las cuentas:', error.message);
  process.exitCode = 1;
});

module.exports = { configuredAccounts, provisionAccounts };
