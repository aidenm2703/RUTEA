import { useState } from 'react'
import { api } from './services/api'

function decodeKey(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(padded + '='.repeat((4 - padded.length % 4) % 4))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

export default function PushNotifications({ token }) {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  async function enable() {
    setBusy(true); setStatus('')
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) throw new Error('Este navegador no admite notificaciones push.')
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') throw new Error('Permite notificaciones en el navegador para activar avisos.')
      const registration = await navigator.serviceWorker.register('/sw.js')
      const { publicKey } = await api('push/public-key')
      let subscription = await registration.pushManager.getSubscription()
      if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(publicKey) })
      await api('push/subscribe', { token, method: 'POST', body: subscription.toJSON() })
      setStatus('Notificaciones activadas en este dispositivo.')
    } catch (error) { setStatus(error.message) }
    finally { setBusy(false) }
  }

  async function disable() {
    setBusy(true); setStatus('')
    try {
      const registration = await navigator.serviceWorker.getRegistration('/sw.js')
      const subscription = await registration?.pushManager.getSubscription()
      if (subscription) {
        await api('push/subscribe', { token, method: 'DELETE', body: { endpoint: subscription.endpoint } })
        await subscription.unsubscribe()
      }
      setStatus('Notificaciones desactivadas en este dispositivo.')
    } catch (error) { setStatus(error.message) }
    finally { setBusy(false) }
  }

  return <section className="panel" aria-labelledby="push-title">
    <h3 id="push-title">Avisos en este dispositivo</h3>
    <p>Actívalos cuando quieras recibir recordatorios de RUTEA. Puedes desactivarlos aquí.</p>
    <div className="place-actions"><button type="button" className="secondary" onClick={enable} disabled={busy}>{busy ? 'Guardando…' : 'Activar notificaciones'}</button><button type="button" className="secondary" onClick={disable} disabled={busy}>Desactivar</button></div>
    {status && <p role="status" aria-live="polite">{status}</p>}
  </section>
}
