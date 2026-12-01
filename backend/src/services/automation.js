const { tracked } = require('./integrationLogs');

async function notifyWorkflow(target, payload, database) {
  const secret = process.env.INTERNAL_API_KEY;
  if (!target || !secret || secret.length < 32) return false;
  try {
    const url = new URL(target);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
      throw new Error('Invalid workflow URL');
    }
    await tracked(database, 'n8n', 'webhook/' + payload.type, async () => {
      const result = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
      if (!result.ok) throw Object.assign(new Error('Webhook rejected event'), { upstreamStatus: result.status });
    });
    return true;
  } catch (error) {
    console.error('No se pudo enviar un evento a n8n', error.name);
    return false;
  }
}

function removalWebhook() {
  try { return new URL('rutea-baja-confirmada', process.env.N8N_WEBHOOK_URL).href; }
  catch { return undefined; }
}
module.exports = { notifyWorkflow, removalWebhook };
