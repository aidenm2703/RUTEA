const { randomBytes } = require('node:crypto');
const bcrypt = require('bcrypt');

async function seedDemoAccounts(database) {
  for (const role of ['traveler', 'business', 'moderator', 'auditor', 'admin']) {
    const email = role + '-demo@rutea.example';
    const password = randomBytes(24).toString('base64url');
    const hash = await bcrypt.hash(password, 12);
    const { rows } = await database.query(`
      insert into rutea.users (email, display_name, password_hash, role, email_verified_at)
      values ($1, $2, $3, $4, now()) on conflict (email) do nothing returning email
    `, [email, 'Demo ' + role, hash, role]);
    if (rows.length) console.log(email + ' ' + password);
    else {
      await database.query('update rutea.users set email_verified_at = coalesce(email_verified_at, now()) where email=$1 and role=$2', [email, role]);
      console.log(email + ' ya existe');
    }
  }
}
module.exports = { seedDemoAccounts };
