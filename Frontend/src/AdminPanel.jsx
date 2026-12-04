import { useEffect, useState } from 'react'
import { Activity, BookOpen, ShieldCheck, Users } from 'lucide-react'
import { api } from './services/api'

const labels = {
  nagerDate: 'Feriados Nager.Date', nasaEonet: 'Eventos NASA EONET', wikimedia: 'Wikivoyage / Wikipedia',
  unsplash: 'Fotos Unsplash', pexels: 'Fotos Pexels', webPush: 'Notificaciones VAPID', googleOAuth: 'Acceso Google',
  iucn: 'IUCN Red List', protectedPlanet: 'Protected Planet', xenoCanto: 'Xeno-canto',
}

export default function AdminPanel({ token, onNavigate }) {
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    api('explore/status', { token, signal: controller.signal })
      .then(setStatus).catch((failure) => { if (!controller.signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [token])

  const apis = status?.apis || {}
  return <section className="admin-dashboard" aria-labelledby="admin-title">
    <header className="page-heading"><p className="eyebrow"><ShieldCheck size={16} aria-hidden="true" /> Acceso restringido por rol administrador</p><h1 id="admin-title">Panel administrativo</h1><p>Centro de control de RUTEA. Las acciones del servidor vuelven a validar el rol admin.</p></header>
    {error && <p role="alert">{error}</p>}
    <div className="card-grid place-results-grid">
      <article className="panel"><h2><Users aria-hidden="true" /> Usuarios</h2><p>La administración de usuarios requiere endpoints de gestión dedicados; el rol no se cambia desde el navegador.</p></article>
      <article className="panel"><h2><BookOpen aria-hidden="true" /> Catálogo y contenidos</h2><p>El catálogo se consulta desde RUTEA. Las pantallas CRUD de lugares, glosario e insignias están pendientes.</p></article>
      <article className="panel"><h2><Activity aria-hidden="true" /> Moderación y bitácoras</h2><div className="place-actions"><button type="button" className="secondary" onClick={() => onNavigate('moderacion')}>Abrir moderación</button><button type="button" className="secondary" onClick={() => onNavigate('auditoria')}>Abrir auditoría</button></div></article>
    </div>
    <section className="panel" aria-labelledby="admin-integrations-title"><h2 id="admin-integrations-title">Configuración de integraciones</h2><p>Configurada indica presencia de variables requeridas; activa refleja si está conectado el módulo del servidor.</p>
      {status ? <ul>{Object.entries(labels).map(([key, label]) => {
        const item = apis[key]
        if (!item) return null
        return <li key={key}><strong>{label}:</strong> {item.configured ? 'Configurada' : 'No configurada'} · {item.active ? 'activa' : 'inactiva'}{item.missing?.length ? ` · Falta: ${item.missing.join(', ')}` : ''}{item.remindersActive === false ? ' · recordatorios programados pendientes' : ''}</li>
      })}</ul> : <p role="status">Cargando estado del backend…</p>}
    </section>
  </section>
}
