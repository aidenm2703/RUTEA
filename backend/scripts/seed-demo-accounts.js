const { randomBytes } = require('node:crypto');
const bcrypt = require('bcrypt');

async function seedDemoAccounts(database) {
  for (const role of ['traveler', 'business', 'moderator', 'auditor', 'admin']) {
    const email = role + '-demo@rutea.example';
    const password = randomBytes(24).toString('base64url');
    const hash = await bcrypt.hash(password, 12);
    const { rows } = await database.query(`
      insert into rutea.users (email, display_name, password_hash, role)
      values ($1, $2, $3, $4) on conflict (email) do nothing returning email
    `, [email, 'Demo ' + role, hash, role]);
    if (rows.length) console.log(email + ' ' + password);
    else console.log(email + ' ya existe');
  }
}
module.exports = { seedDemoAccounts };
