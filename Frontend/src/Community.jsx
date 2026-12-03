import { useEffect, useState } from 'react'
import { Building2, Camera, Route, Users } from 'lucide-react'
import { api } from './services/api'

const themeLabels = {
  general: 'General',
  gastronomy: 'Gastronomía por cantón',
  rural: 'Turismo rural comunitario',
  nature: 'Naturaleza y biodiversidad',
  culture: 'Cultura y patrimonio',
  accessible: 'Turismo accesible',
  free: 'Actividades gratuitas',
}

export default function Community({ token, role, provinces, places }) {
  const [theme, setTheme] = useState('')
  const [routes, setRoutes] = useState([])
  const [photos, setPhotos] = useState([])
  const [claims, setClaims] = useState([])
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const opts = { token, signal: controller.signal }
    Promise.all([
      api(`community/routes${theme ? `?theme=${encodeURIComponent(theme)}` : ''}`, opts),
      api('community/photos', opts),
      api('community/business-claims', opts).catch(() => ({ claims: [] })),
    ])
      .then(([rRes, pRes, cRes]) => {
        if (controller.signal.aborted) return
        setRoutes(rRes.routes)
        setPhotos(pRes.photos)
        setClaims(cRes.claims ?? [])
      })
      .catch((e) => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [token, theme, reload])

  const refresh = () => setReload((n) => n + 1)

  async function publishRoute(event) {
    event.preventDefault()
    setBusy(true); setError(''); setStatus('')
    const fd = new FormData(event.currentTarget)
    try {
      await api('community/routes', {
        token,
        method: 'POST',
        body: {
          title: fd.get('title'),
          provinceSlug: fd.get('provinceSlug') || null,
          theme: fd.get('theme'),
          durationDays: Number(fd.get('durationDays') || 1),
          summary: fd.get('summary'),
          stops: [{ placeSlug: fd.get('stop1'), note: fd.get('note1') }],
        },
      })
      setStatus('Ruta enviada a moderación. Puedes verla en tu lista mientras se revisa.')
      event.currentTarget.reset()
      await refresh()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function submitPhoto(event) {
    event.preventDefault()
    setBusy(true); setError(''); setStatus('')
    const fd = new FormData(event.currentTarget)
    try {
      await api('community/photos', {
        token,
        method: 'POST',
        body: {
          placeSlug: fd.get('placeSlug'),
          caption: fd.get('caption'),
          imageUrl: fd.get('imageUrl'),
          visibility: fd.get('visibility'),
          visitedOn: fd.get('visitedOn') || null,
        },
      })
      setStatus('Fotografía guardada respetando tu preferencia de privacidad.')
      event.currentTarget.reset()
      await refresh()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function submitClaim(event) {
    event.preventDefault()
    setBusy(true); setError(''); setStatus('')
    const fd = new FormData(event.currentTarget)
    try {
      await api('community/business-claims', {
        token,
        method: 'POST',
        body: {
          placeSlug: fd.get('placeSlug'),
          businessLegalId: fd.get('businessLegalId'),
          contactNote: fd.get('contactNote'),
          proposedHours: fd.get('proposedHours') || null,
          proposedWebsite: fd.get('proposedWebsite') || null,
        },
      })
      setStatus('Solicitud de negocio registrada para revisión humana.')
      event.currentTarget.reset()
      await refresh()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  return (
    <section aria-labelledby="community-title">
      <header className="page-heading">
        <p className="eyebrow"><Users size={16} aria-hidden="true" /> Comunidad viajera</p>
        <h1 id="community-title">Rutas compartidas, fotos y turismo local</h1>
        <p>Descubre recorridos temáticos, comparte recomendaciones con moderación y aporta mejoras verificables.</p>
      </header>

      {error && <p className="field-note" role="alert">{error}</p>}
      {status && <p className="field-note" role="status">{status}</p>}

      <section className="panel">
        <div className="section-title">
          <h2><Route size={20} aria-hidden="true" /> Rutas de la comunidad</h2>
          <select aria-label="Filtrar rutas por tema" value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="">Todos los temas</option>
            {Object.entries(themeLabels).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </div>
        {routes.length === 0 ? <p>Aún no hay rutas aprobadas para este tema.</p> : (
          <div className="card-grid place-results-grid">
            {routes.map((r) => (
              <article className="panel place-card" key={r.id}>
                <p className="eyebrow">{themeLabels[r.theme] ?? r.theme} · {r.duration_days} {r.duration_days === 1 ? 'día' : 'días'} · {r.status}</p>
                <h3>{r.title}</h3>
                <p>{r.summary}</p>
                <p className="place-access">Por {r.author_name}</p>
                {Boolean(r.stops?.length) && (
                  <ul>{r.stops.map((s) => <li key={s.stop_order}>{s.place_name}{s.note ? ` · ${s.note}` : ''}</li>)}</ul>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="passport-forms" style={{ marginTop: '16px' }}>
        <section className="panel">
          <h2>Compartir una ruta temática</h2>
          <form onSubmit={publishRoute}>
            <label>Título <input name="title" required minLength={3} maxLength={120} placeholder="Ej. Ruta de cafés y museos en San José" /></label>
            <div className="place-actions">
              <label>Tema
                <select name="theme">
                  {Object.entries(themeLabels).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
              </label>
              <label>Provincia
                <select name="provinceSlug">
                  <option value="">Varias provincias</option>
                  {provinces.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
                </select>
              </label>
              <label>Días <input type="number" name="durationDays" min="1" max="15" defaultValue="1" /></label>
            </div>
            <label>Parada destacada
              <select name="stop1" required>
                <option value="">Elige un destino</option>
                {places.slice(0, 120).map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </label>
            <label>Consejo en esa parada <input name="note1" maxLength={200} placeholder="Ej. Llegar temprano para ver senderos" /></label>
            <label>Resumen de la ruta <textarea name="summary" required minLength={10} maxLength={1000} rows={3} /></label>
            <button disabled={busy}>Enviar ruta a revisión</button>
          </form>
        </section>

        <section className="panel">
          <h2><Camera size={20} aria-hidden="true" /> Fotografías de viajeros</h2>
          <form onSubmit={submitPhoto}>
            <label>Lugar
              <select name="placeSlug" required>
                <option value="">Selecciona un lugar</option>
                {places.slice(0, 120).map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </label>
            <label>URL de fotografía (HTTPS) <input name="imageUrl" type="url" required placeholder="https://..." /></label>
            <label>Descripción <input name="caption" required minLength={3} maxLength={240} /></label>
            <label>Fecha de visita <input name="visitedOn" type="date" defaultValue={new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date())} /></label>
            <label>Visibilidad
              <select name="visibility" defaultValue="private">
                <option value="private">Privada (solo yo)</option>
                <option value="friends">Solo amistades</option>
                <option value="public">Pública (requiere moderación)</option>
              </select>
            </label>
            <button className="secondary" disabled={busy}>Guardar fotografía</button>
          </form>
          {Boolean(photos.length) && (
            <div className="card-grid" style={{ marginTop: '12px' }}>
              {photos.slice(0, 6).map((ph) => (
                <figure key={ph.id} className="place-photo">
                  <img src={ph.image_url} alt={ph.caption} loading="lazy" referrerPolicy="no-referrer" />
                  <figcaption>{ph.place_name}: {ph.caption} · {ph.visibility === 'private' ? 'Privada' : ph.status}</figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>
      </div>

      {['business', 'admin'].includes(role) && (
        <section className="panel" style={{ marginTop: '16px' }}>
          <h2><Building2 size={20} aria-hidden="true" /> Gestión de ficha de negocio</h2>
          <form onSubmit={submitClaim}>
            <label>Establecimiento en RUTEA
              <select name="placeSlug" required>
                <option value="">Selecciona tu ficha</option>
                {places.slice(0, 120).map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </label>
            <label>Cédula jurídica o identificación <input name="businessLegalId" required minLength={4} maxLength={40} /></label>
            <label>Horario propuesto <input name="proposedHours" maxLength={120} /></label>
            <label>Sitio oficial (HTTPS) <input name="proposedWebsite" type="url" placeholder="https://..." /></label>
            <label>Detalle de verificación <textarea name="contactNote" required minLength={5} maxLength={500} rows={2} /></label>
            <button className="secondary" disabled={busy}>Enviar reclamo de ficha</button>
          </form>
          {Boolean(claims.length) && (
            <ul style={{ marginTop: '10px' }}>
              {claims.map((c) => <li key={c.id}>{c.place_name} · {c.status} · {c.contact_note}</li>)}
            </ul>
          )}
        </section>
      )}
    </section>
  )
}
