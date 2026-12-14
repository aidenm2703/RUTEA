const nodemailer = require('nodemailer');
const { tracked } = require('./integrationLogs');

function smtpSettings(env = process.env) {
  const { BREVO_SMTP_USER: user, BREVO_SMTP_KEY: pass, MAIL_FROM: from } = env;
  if (!user || !pass || !from || from.toLowerCase().includes(user.toLowerCase())) return null;
  return { from, transport: {
    host: env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com', port: Number(env.BREVO_SMTP_PORT || 587),
    secure: false, requireTLS: true, auth: { user, pass }, connectionTimeout: 8000, socketTimeout: 10000,
  } };
}

const escape = (text) => text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
async function sendAccountMail(database, email, purpose, link, createTransport = nodemailer.createTransport) {
  const settings = smtpSettings();
  const development = process.env.NODE_ENV === 'development';
  const subject = purpose === 'verify' ? 'Confirma tu correo en RUTEA'
    : purpose === 'deletion' ? 'Tu cuenta de RUTEA fue eliminada'
      : 'Recupera tu contraseña de RUTEA';
  const duration = purpose === 'verify' ? '24 horas' : '30 minutos';
  try {
    await tracked(database, 'Brevo', 'smtp/send', async () => {
      if (!settings) throw new Error('SMTP sin configurar');
      await createTransport(settings.transport).sendMail({
        from: settings.from, to: { address: email, name: '' }, subject,
        text: purpose === 'deletion' ? subject + '\nLa solicitud de eliminación de tu cuenta se completó.'
          : subject + '\n' + link + '\nEl enlace vence en ' + duration + '.',
        html: '<main style="background:#f5ebdd;padding:24px;color:#173f4a"><h1>RUTEA</h1><p>' + escape(subject)
          + (purpose === 'deletion' ? '</p><p>La solicitud de eliminación de tu cuenta se completó.</p></main>'
            : '</p><a style="background:#386641;color:#fff9f0;padding:10px" href="' + escape(link)
              + '">Abrir enlace de RUTEA</a><p>El enlace vence en ' + duration + '.</p></main>'),
      });
    });
    return true;
  } catch {
    if (development) console.info('Enlace local de cuenta RUTEA:', link);
    return false;
  }
}
module.exports = { smtpSettings, sendAccountMail };
