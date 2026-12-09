import { useCallback, useEffect, useState } from 'react'
import {
  Building2,
  Camera,
  CheckCircle2,
  Copy,
  Compass,
  Map as MapIcon,
  Plus,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  UserRoundPlus,
  Users,
} from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'
import { triggerDropletBurst } from './utils/burst'
import { resizePhoto } from './utils/resizePhoto'

const THEMES = [
  { id: '', label: 'Todas' },
  { id: 'general', label: 'General' },
  { id: 'nature', label: 'Naturaleza' },
  { id: 'gastronomy', label: 'Gastronomía' },
  { id: 'rural', label: 'Turismo rural' },
  { id: 'culture', label: 'Cultura' },
  { id: 'accessible', label: 'Accesible' },
  { id: 'free', label: 'Entrada gratuita' },
]

const STATUS_LABEL = {
  pendiente: 'Pendiente de revisión',
  aprobada: 'Aprobada',
  oculta: 'Oculta',
  rechazada: 'Rechazada',
}

export default function Community({ token, role, provinces = [], places = [] }) {
  const [theme, setTheme] = useState('')
  const [routes, setRoutes] = useState([])
  const [photosList, setPhotosList] = useState([])
  const [claims, setClaims] = useState([])
  const [status, setStatus] = useState('')
  const [isError, setIsError] = useState(false)
  const [friendData, setFriendData] = useState({ friendCode: '', friends: [], incoming: [], outgoing: [] })
  const [friendQuery, setFriendQuery] = useState('')
  const [friendResults, setFriendResults] = useState([])
  const [friendNotice, setFriendNotice] = useState('')

  // Publicar ruta compartida
  const [routeForm, setRouteForm] = useState({
    title: '',
    provinceSlug: '',
    theme: 'general',
    durationDays: '1',
    summary: '',
    stop1Slug: '',
    stop1Note: '',
    stop2Slug: '',
    stop2Note: '',
  })

  // Publicar postal comunitaria
  const [photoForm, setPhotoForm] = useState({
    placeSlug: '',
    caption: '',
    imageUrl: '',
    visibility: 'private',
  })

  useEffect(() => {
    if (!token) return
    api('me/friends', { token }).then(setFriendData).catch(() => {})
  }, [token])

  async function searchFriends(event) {
    event.preventDefault()
    if (friendQuery.trim().length < 2) return
    try {
      const result = await api(`me/friends?q=${encodeURIComponent(friendQuery.trim())}`, { token })
      setFriendResults(result.results ?? [])
    } catch (failure) { setFriendNotice(failure.message || 'No se pudo buscar.') }
  }

  async function updateFriend(action, id) {
    try {
      await api(`me/friends/${id}${action === 'accept' ? '/accept' : ''}`, { method: 'POST', token })
      const updated = await api('me/friends', { token })
      setFriendData(updated)
      setFriendResults([])
      setFriendNotice(action === 'accept' ? 'Solicitud aceptada.' : 'Solicitud enviada.')
    } catch (failure) { setFriendNotice(failure.message || 'No se pudo actualizar la amistad.') }
  }

  async function copyFriendCode() {
    try { await navigator.clipboard.writeText(friendData.friendCode); setFriendNotice('Número de amistad copiado.') }
    catch { setFriendNotice('No se pudo copiar el número en este navegador.') }
  }

  // Reclamo de ficha de negocio (P11)
  const [claimForm, setClaimForm] = useState({
    placeSlug: '',
    businessLegalId: '',
    contactNote: '',
    proposedHours: '',
    proposedWebsite: '',
  })

  const notify = (msg, err = false) => {
    setStatus(msg)
    setIsError(err)
  }

  const loadAll = useCallback(async (activeTheme = theme) => {
    if (!token) return
    const query = activeTheme ? `?theme=${encodeURIComponent(activeTheme)}` : ''
    try {
      const [rRes, pRes, cRes] = await Promise.all([
        api(`community/routes${query}`, { token }),
        api('community/photos', { token }),
        api('community/business-claims', { token }),
      ])
      setRoutes(rRes?.routes ?? [])
      setPhotosList(pRes?.photos ?? [])
      setClaims(cRes?.claims ?? [])
    } catch (err) {
      notify(err.message || 'No se pudo cargar el espacio comunitario.', true)
    }
  }, [token, theme])

  useEffect(() => {
    if (!token) return
    const q = theme ? `?theme=${encodeURIComponent(theme)}` : ''
    let cancelled = false
    Promise.all([
      api(`community/routes${q}`, { token }),
      api('community/photos', { token }),
      api('community/business-claims', { token }),
    ])
      .then(([rRes, pRes, cRes]) => {
        if (cancelled) return
        setRoutes(rRes?.routes ?? [])
        setPhotosList(pRes?.photos ?? [])
        setClaims(cRes?.claims ?? [])
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'No se pudo cargar comunidad.', true)
      })
    return () => { cancelled = true }
  }, [token, theme])

  async function submitRoute(event) {
    event.preventDefault()
    if (!token) return
    const btn = event.currentTarget.querySelector('button[type="submit"]')
    const stops = [
      routeForm.stop1Slug ? { placeSlug: routeForm.stop1Slug, note: routeForm.stop1Note } : null,
      routeForm.stop2Slug ? { placeSlug: routeForm.stop2Slug, note: routeForm.stop2Note } : null,
    ].filter(Boolean)
    try {
      await api('community/routes', {
        method: 'POST',
        token,
        body: {
          title: routeForm.title,
          provinceSlug: routeForm.provinceSlug || null,
          theme: routeForm.theme,
          durationDays: Number(routeForm.durationDays || 1),
          summary: routeForm.summary,
          stops,
        },
      })
      triggerDropletBurst(btn, 'nature', { count: 14 })
      setRouteForm({
        title: '',
        provinceSlug: '',
        theme: 'general',
        durationDays: '1',
        summary: '',
        stop1Slug: '',
        stop1Note: '',
        stop2Slug: '',
        stop2Note: '',
      })
      notify('Ruta enviada a mesa de revisión. Aparece en tu cuaderno mientras se valida.')
      await loadAll()
    } catch (err) {
      notify(err.message || 'No se pudo publicar la ruta.', true)
    }
  }

  async function submitPhoto(event) {
    event.preventDefault()
    if (!token) return
    const btn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      await api('community/photos', {
        method: 'POST',
        token,
        body: photoForm,
      })
      triggerDropletBurst(btn, 'star', { count: 12 })
      setPhotoForm({ placeSlug: '', caption: '', imageUrl: '', visibility: 'private' })
      notify(
        photoForm.visibility === 'public'
          ? 'Postal enviada: pasará por moderación antes de verse públicamente.'
          : 'Postal guardada en tu álbum privado.',
      )
      await loadAll()
    } catch (err) {
      notify(err.message || 'No se pudo subir la postal.', true)
    }
  }

  async function selectCommunityPhoto(file) {
    if (!file) return
    try {
      const imageUrl = await resizePhoto(file)
      setPhotoForm((current) => ({ ...current, imageUrl }))
      notify('Foto lista para guardar.')
    } catch (failure) { notify(failure.message, true) }
  }

  async function submitClaim(event) {
    event.preventDefault()
    if (!token) return
    const btn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      await api('community/business-claims', {
        method: 'POST',
        token,
        body: {
          placeSlug: claimForm.placeSlug,
          businessLegalId: claimForm.businessLegalId,
          contactNote: claimForm.contactNote,
          proposedHours: claimForm.proposedHours || null,
          proposedWebsite: claimForm.proposedWebsite || null,
        },
      })
      triggerDropletBurst(btn, 'stamp', { count: 14 })
      setClaimForm({
        placeSlug: '',
        businessLegalId: '',
        contactNote: '',
        proposedHours: '',
        proposedWebsite: '',
      })
      notify('Solicitud de verificación de ficha registrada. Un revisor humano validará la cédula jurídica.')
      await loadAll()
    } catch (err) {
      notify(err.message || 'No se pudo registrar la solicitud.', true)
    }
  }

  const canClaimBusiness = ['business', 'admin'].includes(role)

  if (!token) {
    return (
      <section className="tn-page">
        <header className="tn-masthead">
          <div className="tn-masthead-copy">
            <div className="tn-kicker-row">
              <span className="tn-kicker"><Compass size={13} /> Comunidad Viajera · P11</span>
            </div>
            <h2>Rutas compartidas, postales y gestión de negocios</h2>
            <p>Inicia sesión en el pasaporte para compartir rutas por Costa Rica, guardar postales de viaje o reclamar la ficha oficial de tu negocio.</p>
          </div>
        </header>
      </section>
    )
  }

  return (
    <section className="tn-page community-page" aria-label="Comunidad y gestión de negocios">
      <header className="rutea-page-hero rutea-page-hero--community">
        <img className="rutea-page-hero-bg" src={photos.ginger.src} alt="" aria-hidden="true" />
        <div className="rutea-page-hero-scrim" aria-hidden="true" />
        <div className="rutea-page-hero-inner">
          <div className="rutea-page-hero-top">
            <span className="rutea-page-hero-kicker">
              <Sparkles size={13} aria-hidden="true" /> Bitácora Compartida · Costa Rica
            </span>
            <span className="rutea-page-hero-pill">
              <ShieldCheck size={12} aria-hidden="true" /> Ley 8968 · Moderación activa
            </span>
          </div>

          <div className="rutea-page-hero-grid">
            <div className="rutea-page-hero-copy">
              <p className="rutea-page-hero-script">Viajeros reales, rutas vivas</p>
              <h2>Comunidad viajera y reclamo de fichas</h2>
              <p>
                Descubrí recorridos curados por viajeros, conservá postales privadas o públicas con moderación previa y acreditá comercios reales ante RUTEA.
              </p>

              <div className="rutea-page-hero-metrics">
                <span className="rutea-hero-chip rutea-hero-chip--coral">
                  <Users size={14} aria-hidden="true" />
                  <strong>{friendData.friends?.length ?? 0}</strong> amistades
                </span>
                <span className="rutea-hero-chip rutea-hero-chip--emerald">
                  <RouteIcon size={14} aria-hidden="true" />
                  <strong>{routes.length}</strong> rutas compartidas
                </span>
                <span className="rutea-hero-chip rutea-hero-chip--gold">
                  <Camera size={14} aria-hidden="true" />
                  <strong>{photosList.length}</strong> postales
                </span>
              </div>
            </div>

            <div className="rutea-page-hero-polaroids" aria-hidden="true">
              <figure className="rutea-hero-polaroid rutea-hero-polaroid--back">
                <img src={photos.beach.src} alt="" loading="lazy" />
                <figcaption>Postales ticas</figcaption>
              </figure>
              <figure className="rutea-hero-polaroid rutea-hero-polaroid--front">
                <img src={photos.national.src} alt="" loading="lazy" />
                <figcaption>Comercios locales</figcaption>
              </figure>
            </div>
          </div>
        </div>
      </header>

      {status && (
        <div role="status" className={`tn-status-toast ${isError ? 'is-error' : ''}`}>
          {status}
        </div>
      )}

      <section className="tn-card com-friends-hub" aria-label="Amistades de RUTEA">
        <div className="tn-section-head"><h3><Users size={18} /> Amistades</h3><span className="tn-badge tn-badge-ok">{friendData.friends?.length ?? 0} amigos</span></div>
        <div className="com-friends-code"><div><small>Tu número para que te encuentren</small><strong>{friendData.friendCode || 'Cargando…'}</strong></div>
          <button type="button" className="tn-btn tn-btn-lagoon" onClick={copyFriendCode} disabled={!friendData.friendCode}><Copy size={15} /> Copiar número</button></div>
        <form className="com-friends-search" onSubmit={searchFriends}>
          <label className="tn-field">Busca por nombre o número de amistad
            <input value={friendQuery} onChange={(event) => setFriendQuery(event.target.value)} minLength={2} maxLength={80} placeholder="Nombre o número de 10 dígitos" />
          </label><button className="tn-btn tn-btn-lagoon" type="submit"><UserRoundPlus size={15} /> Buscar</button>
        </form>
        {friendNotice && <p role="status" className="com-friend-notice">{friendNotice}</p>}
        {friendResults.map((person) => <div className="com-friend-row" key={person.id}><span>{person.display_name} <small>#{person.friend_code}</small></span><button className="tn-btn tn-btn-lagoon" type="button" onClick={() => updateFriend('request', person.id)}>Agregar</button></div>)}
        {friendData.incoming?.map((friend) => <div className="com-friend-row" key={friend.other_id}><span>{friend.other_name} te envió una solicitud</span><button className="tn-btn tn-btn-lagoon" type="button" onClick={() => updateFriend('accept', friend.other_id)}>Aceptar</button></div>)}
        {friendData.friends?.length > 0 && <p className="com-friends-list">Amigos: {friendData.friends.map((friend) => friend.other_name).join(' · ')}</p>}
      </section>

      {/* Filtros por tema */}
      <div className="tn-pill-strip" role="group" aria-label="Filtrar rutas por tema">
        {THEMES.map((item) => (
          <button
            key={item.id || 'all'}
            type="button"
            className={`tn-pill ${theme === item.id ? 'active' : ''}`}
            onClick={() => setTheme(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Columnas Comunidad: Rutas + Postales */}
      <div className="com-two-col">
        <section className="tn-card" aria-label="Rutas temáticas compartidas">
          <div className="tn-section-head">
            <h3><RouteIcon size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Rutas de la comunidad</h3>
            <span className="tn-badge tn-badge-ok">{routes.length} ruta(s)</span>
          </div>

          <form onSubmit={submitRoute}>
            <div className="tn-field-grid">
              <label className="tn-field">
                Título del recorrido
                <input
                  placeholder="Ej. Cafetales y miradores de Orosi"
                  value={routeForm.title}
                  onChange={(e) => setRouteForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </label>
              <label className="tn-field">
                Provincia
                <select
                  value={routeForm.provinceSlug}
                  onChange={(e) => setRouteForm((p) => ({ ...p, provinceSlug: e.target.value }))}
                >
                  <option value="">Multi-provincia</option>
                  {provinces.map((prov) => (
                    <option key={prov.slug} value={prov.slug}>{prov.name}</option>
                  ))}
                </select>
              </label>
              <label className="tn-field">
                Temática
                <select
                  value={routeForm.theme}
                  onChange={(e) => setRouteForm((p) => ({ ...p, theme: e.target.value }))}
                >
                  {THEMES.filter((t) => t.id).map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </label>
              <label className="tn-field">
                Duración (días)
                <input
                  type="number"
                  min="1"
                  max="15"
                  value={routeForm.durationDays}
                  onChange={(e) => setRouteForm((p) => ({ ...p, durationDays: e.target.value }))}
                />
              </label>
            </div>

            <div className="tn-field-grid" style={{ marginTop: 10 }}>
              <label className="tn-field">
                Parada 1 (catálogo)
                <select
                  value={routeForm.stop1Slug}
                  onChange={(e) => setRouteForm((p) => ({ ...p, stop1Slug: e.target.value }))}
                  required
                >
                  <option value="">Selecciona destino…</option>
                  {places.map((pl) => (
                    <option key={pl.slug} value={pl.slug}>{pl.name}</option>
                  ))}
                </select>
              </label>
              <label className="tn-field">
                Nota parada 1
                <input
                  placeholder="Consejo breve (opcional)"
                  value={routeForm.stop1Note}
                  onChange={(e) => setRouteForm((p) => ({ ...p, stop1Note: e.target.value }))}
                />
              </label>
              <label className="tn-field">
                Parada 2 (opcional)
                <select
                  value={routeForm.stop2Slug}
                  onChange={(e) => setRouteForm((p) => ({ ...p, stop2Slug: e.target.value }))}
                >
                  <option value="">Ninguna</option>
                  {places.map((pl) => (
                    <option key={pl.slug} value={pl.slug}>{pl.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="tn-field" style={{ marginTop: 10 }}>
              Crónica y recomendaciones de la ruta
              <textarea
                placeholder="Describe qué la hace especial, mejores horas o consejos de acceso…"
                value={routeForm.summary}
                onChange={(e) => setRouteForm((p) => ({ ...p, summary: e.target.value }))}
                required
              />
            </label>

            <div style={{ marginTop: 12 }}>
              <button type="submit" className="tn-btn tn-btn-primary">
                <Plus size={15} /> Compartir ruta
              </button>
            </div>
          </form>

          <div className="com-feed-list">
            {routes.length === 0 ? (
              <div className="tn-empty">No hay rutas aprobadas para este filtro todavía. ¡Comparte la primera!</div>
            ) : routes.map((r) => (
              <article key={r.id} className="com-post">
                <div className="com-post-meta">
                  <span>Por <strong>{r.author_name}</strong> · {r.duration_days} día(s)</span>
                  <span className={`tn-badge ${r.status === 'aprobada' ? 'tn-badge-ok' : 'tn-badge-warn'}`}>
                    {STATUS_LABEL[r.status] || r.status}
                  </span>
                </div>
                <strong style={{ fontSize: '1.02rem', color: 'var(--rutea-night)' }}>{r.title}</strong>
                <p style={{ margin: '6px 0 8px', fontSize: '0.88rem', color: 'var(--rutea-ink-muted)' }}>{r.summary}</p>
                {Array.isArray(r.stops) && r.stops.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {r.stops.map((s) => (
                      <span key={`${r.id}-${s.stop_order}`} className="tn-badge tn-badge-earth">
                        <MapIcon size={12} /> {s.stop_order}. {s.place_name}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="tn-card" aria-label="Postales y fotografías comunitarias">
          <div className="tn-section-head">
            <h3><Camera size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Postales de viaje</h3>
            <span className="tn-badge tn-badge-lagoon">{photosList.length} imagen(es)</span>
          </div>

          <form onSubmit={submitPhoto}>
            <div className="tn-field-grid">
              <label className="tn-field">
                Lugar fotografiado
                <select
                  value={photoForm.placeSlug}
                  onChange={(e) => setPhotoForm((p) => ({ ...p, placeSlug: e.target.value }))}
                  required
                >
                  <option value="">Selecciona destino…</option>
                  {places.map((pl) => (
                    <option key={pl.slug} value={pl.slug}>{pl.name}</option>
                  ))}
                </select>
              </label>
              <label className="tn-field">
                Visibilidad
                <select
                  value={photoForm.visibility}
                  onChange={(e) => setPhotoForm((p) => ({ ...p, visibility: e.target.value }))}
                >
                  <option value="private">Solo yo</option>
                  <option value="friends">Solo mis amigos</option>
                  <option value="public">Pública (requiere revisión)</option>
                </select>
              </label>
            </div>

            <label className="tn-field" style={{ marginTop: 10 }}>
              Sube una foto (JPG, PNG o WebP; máximo 8 MB)
              <input key={photoForm.imageUrl ? 'photo-ready' : 'photo-empty'} type="file" accept="image/jpeg,image/png,image/webp" required={!photoForm.imageUrl} onChange={(event) => selectCommunityPhoto(event.target.files?.[0])} />
              {photoForm.imageUrl && <img className="com-photo-upload-preview" src={photoForm.imageUrl} alt="Vista previa de la postal" />}
            </label>

            <label className="tn-field" style={{ marginTop: 10 }}>
              Pie de foto
              <input
                placeholder="Ej. Amanecer despejado desde el mirador"
                value={photoForm.caption}
                onChange={(e) => setPhotoForm((p) => ({ ...p, caption: e.target.value }))}
                required
              />
            </label>

            <div style={{ marginTop: 12 }}>
              <button type="submit" className="tn-btn tn-btn-lagoon">
                <Camera size={15} /> Guardar postal
              </button>
            </div>
          </form>

          {photosList.length === 0 ? (
            <div className="tn-empty" style={{ marginTop: 16 }}>Aún no hay postales registradas.</div>
          ) : (
            <div className="com-photo-grid">
              {photosList.map((ph) => (
                <figure key={ph.id} className="com-photo-card">
                  <img src={ph.image_url} alt={ph.caption} loading="lazy" />
                  <figcaption>
                    <strong style={{ fontSize: '0.9rem', color: 'var(--rutea-night)' }}>{ph.place_name}</strong>
                    <span style={{ fontSize: '0.84rem', color: 'var(--rutea-ink-muted)' }}>{ph.caption}</span>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: '0.75rem' }}>
                      <span>{ph.author_name}</span>
                      <span className={`tn-badge ${ph.status === 'aprobada' ? 'tn-badge-ok' : 'tn-badge-warn'}`}>
                        {ph.visibility === 'private' ? 'Privada' : STATUS_LABEL[ph.status] || ph.status}
                      </span>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* P11 — Solicitud de negocio */}
      <section className="tn-card com-p11-shell" aria-label="Solicitud oficial de ficha de negocio P11">
        <div className="tn-section-head">
          <div>
            <span className="tn-kicker" style={{ marginBottom: 6 }}><Building2 size={13} /> Acreditación Comercial · P11</span>
            <h3>Reclamar o actualizar ficha de negocio en RUTEA</h3>
          </div>
          <span className="tn-badge tn-badge-lagoon">
            <ShieldCheck size={13} /> Revisión humana obligatoria
          </span>
        </div>

        <div className="com-p11-steps">
          <div className="com-p11-step">
            <span className="com-p11-num">1</span>
            <div><strong>Elige tu destino</strong><br /><small>Selecciona la ficha existente en Costa Rica.</small></div>
          </div>
          <div className="com-p11-step">
            <span className="com-p11-num">2</span>
            <div><strong>Cédula jurídica</strong><br /><small>Aporta respaldo legal verificable de propiedad.</small></div>
          </div>
          <div className="com-p11-step">
            <span className="com-p11-num">3</span>
            <div><strong>Horario y web oficial</strong><br /><small>Propón horarios vigentes y dominio HTTPS.</small></div>
          </div>
          <div className="com-p11-step">
            <span className="com-p11-num">4</span>
            <div><strong>Custodia verificada</strong><br /><small>Moderación aprueba antes de publicar cambios.</small></div>
          </div>
        </div>

        {canClaimBusiness ? (
          <form onSubmit={submitClaim}>
            <div className="tn-field-grid">
              <label className="tn-field">
                1. Ficha del lugar
                <select
                  value={claimForm.placeSlug}
                  onChange={(e) => setClaimForm((p) => ({ ...p, placeSlug: e.target.value }))}
                  required
                >
                  <option value="">Selecciona ficha…</option>
                  {places.map((pl) => (
                    <option key={pl.slug} value={pl.slug}>{pl.name} ({pl.province})</option>
                  ))}
                </select>
              </label>

              <label className="tn-field">
                2. Cédula jurídica o ID comercial
                <input
                  placeholder="Ej. 3-101-123456"
                  value={claimForm.businessLegalId}
                  onChange={(e) => setClaimForm((p) => ({ ...p, businessLegalId: e.target.value }))}
                  required
                />
              </label>

              <label className="tn-field">
                3. Horario propuesto (opcional)
                <input
                  placeholder="Ej. Mar–Dom 7:00 a. m. – 5:00 p. m."
                  value={claimForm.proposedHours}
                  onChange={(e) => setClaimForm((p) => ({ ...p, proposedHours: e.target.value }))}
                />
              </label>

              <label className="tn-field">
                Sitio web oficial HTTPS (opcional)
                <input
                  type="url"
                  placeholder="https://minegocio.cr"
                  value={claimForm.proposedWebsite}
                  onChange={(e) => setClaimForm((p) => ({ ...p, proposedWebsite: e.target.value }))}
                />
              </label>
            </div>

            <label className="tn-field" style={{ marginTop: 10 }}>
              4. Nota de verificación y contacto responsable
              <textarea
                placeholder="Explica tu vínculo con el establecimiento y datos verificables (sin contraseñas)."
                value={claimForm.contactNote}
                onChange={(e) => setClaimForm((p) => ({ ...p, contactNote: e.target.value }))}
                required
              />
            </label>

            <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button type="submit" className="tn-btn tn-btn-primary">
                <CheckCircle2 size={16} /> Enviar solicitud de acreditación
              </button>
              <small style={{ color: 'var(--rutea-ink-muted)' }}>
                Datos protegidos bajo Ley 8968 · Cero publicación automática sin validación.
              </small>
            </div>
          </form>
        ) : (
          <div className="tn-empty">
            Esta sección habilita formularios de acreditación para cuentas con rol <strong>negocio</strong> o <strong>administración</strong> (tu rol actual: <strong>{role || 'viajero'}</strong>).
          </div>
        )}

        {claims.length > 0 && (
          <div className="com-feed-list" style={{ marginTop: 18 }}>
            {claims.map((cl) => (
              <article key={cl.id} className="com-post">
                <div className="com-post-meta">
                  <span><strong>{cl.place_name}</strong> · Cédula {cl.business_legal_id}</span>
                  <span className={`tn-badge ${cl.status === 'aprobada' ? 'tn-badge-ok' : cl.status === 'rechazada' ? 'tn-badge-warn' : 'tn-badge-lagoon'}`}>
                    {STATUS_LABEL[cl.status] || cl.status}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.86rem' }}>{cl.contact_note}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}
