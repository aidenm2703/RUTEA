const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client();

async function verifyGoogleCredential(credential, audience) {
  const ticket = await client.verifyIdToken({ idToken: credential, audience });
  const payload = ticket.getPayload();
  if (!payload || payload.email_verified !== true || typeof payload.sub !== 'string' || typeof payload.email !== 'string') {
    throw new Error('Google no devolvió una cuenta con correo verificado.');
  }
  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: String(payload.name || payload.given_name || payload.email).trim().slice(0, 80),
  };
}

module.exports = { verifyGoogleCredential };
