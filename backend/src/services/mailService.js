const nodemailer = require('nodemailer');
const { tracked } = require('./integrationLogs');

const MAIL_COPY = {
  es: {
    verifySubject: 'Confirma tu correo en RUTEA',
    resetSubject: 'Recupera tu contraseña de RUTEA',
    verifyDuration: '24 horas',
    resetDuration: '30 minutos',
    cta: 'Abrir enlace de RUTEA',
    expires: (d) => `El enlace vence en ${d}.`,
  },
  en: {
    verifySubject: 'Confirm your email on RUTEA',
    resetSubject: 'Reset your RUTEA password',
    verifyDuration: '24 hours',
    resetDuration: '30 minutes',
    cta: 'Open RUTEA link',
    expires: (d) => `This link expires in ${d}.`,
  },
  fr: {
    verifySubject: 'Confirmez votre e-mail sur RUTEA',
    resetSubject: 'Réinitialisez votre mot de passe RUTEA',
    verifyDuration: '24 heures',
    resetDuration: '30 minutes',
    cta: 'Ouvrir le lien RUTEA',
    expires: (d) => `Ce lien expire dans ${d}.`,
  },
  de: {
    verifySubject: 'Bestätige deine E-Mail bei RUTEA',
    resetSubject: 'Setze dein RUTEA-Passwort zurück',
    verifyDuration: '24 Stunden',
    resetDuration: '30 Minuten',
    cta: 'RUTEA-Link öffnen',
    expires: (d) => `Dieser Link läuft in ${d} ab.`,
  },
  pt: {
    verifySubject: 'Confirme seu e-mail no RUTEA',
    resetSubject: 'Recupere sua senha do RUTEA',
    verifyDuration: '24 horas',
    resetDuration: '30 minutos',
    cta: 'Abrir link do RUTEA',
    expires: (d) => `O link expira em ${d}.`,
  },
  it: {
    verifySubject: 'Conferma la tua email su RUTEA',
    resetSubject: 'Reimposta la tua password di RUTEA',
    verifyDuration: '24 ore',
    resetDuration: '30 minuti',
    cta: 'Apri il link di RUTEA',
    expires: (d) => `Il link scade tra ${d}.`,
  },
};

function smtpSettings(env = process.env) {
  const { BREVO_SMTP_USER: user, BREVO_SMTP_KEY: pass, MAIL_FROM: from } = env;
  if (!user || !pass || !from || from.toLowerCase().includes(user.toLowerCase())) return null;
  return {
    from,
    transport: {
      host: env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com',
      port: Number(env.BREVO_SMTP_PORT || 587),
      secure: false,
      requireTLS: true,
      auth: { user, pass },
      connectionTimeout: 8000,
      socketTimeout: 10000,
    },
  };
}

const escape = (text) => text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function sendAccountMail(database, email, purpose, link, createTransport = nodemailer.createTransport, lang = 'es') {
  const settings = smtpSettings();
  const development = process.env.NODE_ENV === 'development';
  const copy = MAIL_COPY[lang] || MAIL_COPY.es;
  const subject = purpose === 'verify' ? copy.verifySubject : copy.resetSubject;
  const duration = purpose === 'verify' ? copy.verifyDuration : copy.resetDuration;
  const expiryText = copy.expires(duration);
  try {
    await tracked(database, 'Brevo', 'smtp/send', async () => {
      if (!settings) throw new Error('SMTP sin configurar');
      await createTransport(settings.transport).sendMail({
        from: settings.from,
        to: { address: email, name: '' },
        subject,
        text: `${subject}\n${link}\n${expiryText}`,
        html: `<main style="background:#f5ebdd;padding:24px;color:#173f4a"><h1>RUTEA</h1><p>${escape(subject)}</p><a style="background:#386641;color:#fff9f0;padding:10px" href="${escape(link)}">${escape(copy.cta)}</a><p>${escape(expiryText)}</p></main>`,
      });
    });
    return true;
  } catch {
    if (development) console.info('Enlace local de cuenta RUTEA:', link);
    return false;
  }
}

module.exports = { smtpSettings, sendAccountMail, MAIL_COPY };
