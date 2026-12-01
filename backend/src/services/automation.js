async function notifyWorkflow(target, payload) {
  const secret = process.env.N8N_RUTEA_SECRET;
  if (!target || !secret || secret.length < 32) return false;
  try {
    const url = new URL(target);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
      throw new Error('Invalid workflow URL');
    }
    const result = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!result.ok) throw new Error('Webhook rejected event');
    return true;
  } catch (error) {
    console.error('No se pudo enviar un evento a n8n', error.name);
    return false;
  }
}

module.exports = { notifyWorkflow };
