self.addEventListener('push', (event) => {
  const payload = (() => {
    try { return event.data?.json() || {} }
    catch { return { body: event.data?.text() || '' } }
  })()
  const title = payload.title || 'RUTEA'
  event.waitUntil(self.registration.showNotification(title, {
    body: payload.body || 'Tienes un aviso de tu bitácora de viaje.',
    icon: '/favicon.svg',
    data: { url: payload.url || '/#vista=viajes' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/#vista=viajes', self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const match = clients.find((client) => new URL(client.url).origin === self.location.origin)
    if (match) { match.navigate(target); return match.focus() }
    return self.clients.openWindow(target)
  }))
})
