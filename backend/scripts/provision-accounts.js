const bcrypt = require('bcrypt');
const { createDatabase } = require('../src/config/database');
const { loadEnv } = require('../src/config/loadEnv');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function collectAccountsFromEnv(env = process.env) {
  const specs = [];
  const adminEmailsRaw = [env.RUTEA_ADMIN_EMAILS, env.RUTEA_ADMIN_EMAIL]
    .filter(Boolean)
    .join(',');
  const adminEmails = [...new Set(
    adminEmailsRaw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  )];
  const adminPassword = String(env.RUTEA_ADMIN_PASSWORD || '');

  if (adminEmails.length > 0 && adminPassword) {
    for (const email of adminEmails) {
      specs.push({
        email,
        password: adminPassword,
        role: 'admin',
        displayName: 'Administración RUTEA',
        minLength: 16,
      });
    }
  }

  const userEmail = String(env.RUTEA_USUARIO_EMAIL || '').trim().toLowerCase();
  const userPassword = String(env.RUTEA_USUARIO_PASSWORD || '');
  if (userEmail && userPassword) {
    specs.push({
      email: userEmail,
      password: userPassword,
      role: 'traveler',
      displayName: 'Viajero RUTEA',
      minLength: 12,
    });
  }

  return specs;
}

async function provisionConfiguredAccounts(database, { apply = false, silentIfEmpty = false } = {}) {
  const specs = collectAccountsFromEnv(process.env);
  if (specs.length === 0) {
    if (!silentIfEmpty) {
      console.log('[accounts] No se encontraron variables RUTEA_ADMIN_EMAIL/PASSWORD ni RUTEA_USUARIO_EMAIL/PASSWORD.');
    }
    return { ok: true, count: 0, errors: [] };
  }

  const errors = [];
  for (const spec of specs) {
    if (!EMAIL_PATTERN.test(spec.email)) {
      errors.push(`Correo inválido (${spec.role}): ${spec.email}`);
    }
    if (spec.password.length < spec.minLength) {
      errors.push(`La contraseña para ${spec.email} (${spec.role}) debe tener al menos ${spec.minLength} caracteres (actual: ${spec.password.length}).`);
    }
  }

  if (errors.length > 0) {
    for (const err of errors) console.error(`[accounts] ${err}`);
    return { ok: false, count: 0, errors };
  }

  if (!apply) {
    console.log(`[accounts] Validación correcta para ${specs.length} cuenta(s):`);
    for (const spec of specs) {
      console.log(`  - ${spec.email} (rol: ${spec.role}, longitud clave: ${spec.password.length})`);
    }
    console.log('[accounts] Ejecuta con --apply para crear/actualizar estas cuentas en la base de datos.');
    return { ok: true, count: specs.length, errors: [] };
  }

  for (const spec of specs) {
    const passwordHash = await bcrypt.hash(spec.password, 12);
    await database.query(`
      insert into rutea.users (
        display_name, email, password_hash, role, email_verified_at, terms_version, terms_accepted_at
      )
      values ($1, $2, $3, $4, now(), '2026-01', now())
      on conflict (email) do update set
        password_hash = excluded.password_hash,
        role = excluded.role,
        email_verified_at = coalesce(rutea.users.email_verified_at, now()),
        credential_version = coalesce(rutea.users.credential_version, 0) + 1
    `, [spec.displayName, spec.email, passwordHash, spec.role]);
    console.log(`[accounts] Cuenta aprovisionada (${spec.role}): ${spec.email}`);
  }

  return { ok: true, count: specs.length, errors: [] };
}

if (require.main === module) {
  loadEnv();
  const apply = process.argv.includes('--apply');
  const database = createDatabase();
  provisionConfiguredAccounts(database, { apply, silentIfEmpty: false })
    .then(async (result) => {
      await database.end().catch(() => {});
      if (!result.ok) process.exit(1);
    })
    .catch(async (error) => {
      console.error('[accounts] Error al aprovisionar cuentas:', error.message);
      await database.end().catch(() => {});
      process.exit(1);
    });
}

module.exports = { provisionConfiguredAccounts, collectAccountsFromEnv };
