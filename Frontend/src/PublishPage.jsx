import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  Compass,
  Globe,
  ImagePlus,
  Lock,
  MapPin,
  Plus,
  Route as RouteIcon,
  Sparkles,
} from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'
import PlaceSearchInput from './PlaceSearchInput'
import { resizePhoto } from './utils/resizePhoto'
import { triggerDropletBurst } from './utils/burst'

const THEMES = [
  { id: 'general', label: 'General' },
  { id: 'nature', label: 'Naturaleza' },
  { id: 'gastronomy', label: 'Gastronomía' },
  { id: 'rural', label: 'Turismo rural' },
  { id: 'culture', label: 'Cultura' },
  { id: 'accessible', label: 'Accesible' },
  { id: 'free', label: 'Entrada gratuita' },
]

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export default function PublishPage({
  token,
  initialMode = 'photo',
  provinces = [],
  places = [],
  accountVisibility = 'private',
  onBack,
  onPublished,
}) {
  const enforcedVisibility = accountVisibility === 'public' ? 'public' : 'friends'
  const [mode, setMode] = useState(initialMode === 'route' ? 'route' : 'photo')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [isError, setIsError] = useState(false)

  const [photoForm, setPhotoForm] = useState({
    placeSlug: '',
    caption: '',
    imageUrl: '',
    visibility: 'public',
    visitedOn: todayIso(),
  })

  const [routeForm, setRouteForm] = useState({
    title: '',
    provinceSlug: '',
    theme: 'nature',
    durationDays: '1',
    summary: '',
    stop1Slug: '',
    stop1Note: '',
    stop2Slug: '',
    stop2Note: '',
  })

  const placeNames = useMemo(
    () => new Map(places.map((p) => [p.slug, p.name])),
    [places],
  )

  const notify = (msg, err = false) => {
    setStatus(msg)
    setIsError(err)
  }

  async function handleFileSelect(event) {
    const file = event.target.files?.[0]
    if (!file) return
    notify('')
    try {
      const dataUrl = await resizePhoto(file, 260000)
      setPhotoForm((prev) => ({ ...prev, imageUrl: dataUrl }))
      notify('Foto lista para publicar.')
    } catch (err) {
      notify(err.message || 'No se pudo procesar la foto.', true)
    }
  }

  async function handleSubmitPhoto(event) {
    event.preventDefault()
    if (!token) return
    if (!photoForm.placeSlug) {
      notify('Buscá y seleccioná el destino fotografiado de la lista.', true)
      return
    }
    if (!photoForm.imageUrl) {
      notify('Subí una foto JPG, PNG o WebP antes de publicar.', true)
      return
    }
    setBusy(true)
    notify('')
    const btn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      await api('community/photos', {
        method: 'POST',
        token,
        body: {
          placeSlug: photoForm.placeSlug,
          caption: photoForm.caption.trim(),
          imageUrl: photoForm.imageUrl,
          visibility: enforcedVisibility,
          visitedOn: photoForm.visitedOn || todayIso(),
        },
      })
      triggerDropletBurst(btn, 'star', { count: 16 })
      notify(
        enforcedVisibility === 'public'
          ? 'Postal enviada a moderación. Aparecerá en Comunidad cuando se apruebe.'
          : '¡Postal privada guardada para tu perfil y amistades!',
      )
      setPhotoForm({
        placeSlug: '',
        caption: '',
        imageUrl: '',
        visibility: 'public',
        visitedOn: todayIso(),
      })
      window.setTimeout(() => onPublished?.('photo'), 850)
    } catch (err) {
      notify(err.message || 'No se pudo publicar la foto. Revisá los campos e intentá de nuevo.', true)
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmitRoute(event) {
    event.preventDefault()
    if (!token) return
    if (!routeForm.stop1Slug) {
      notify('Buscá y seleccioná al menos la primera parada de tu ruta.', true)
      return
    }
    setBusy(true)
    notify('')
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
          title: routeForm.title.trim(),
          provinceSlug: routeForm.provinceSlug || null,
          visibility: enforcedVisibility,
          theme: routeForm.theme,
          durationDays: Number(routeForm.durationDays || 1),
          summary: routeForm.summary.trim(),
          stops,
        },
      })
      triggerDropletBurst(btn, 'nature', { count: 16 })
      notify('Ruta enviada a moderación. La verás en tu perfil y aparecerá en Comunidad cuando se apruebe.')
      setRouteForm({
        title: '',
        provinceSlug: '',
        theme: 'nature',
        durationDays: '1',
        summary: '',
        stop1Slug: '',
        stop1Note: '',
        stop2Slug: '',
        stop2Note: '',
      })
      window.setTimeout(() => onPublished?.('route'), 850)
    } catch (err) {
      notify(err.message || 'No se pudo publicar la ruta.', true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="tn-page pub-page" aria-label="Crear nueva publicación en RUTEA">
      <div className="pub-topbar">
        <button type="button" className="tn-btn tn-btn-secondary" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" /> Volver
        </button>
        <span className="pub-topbar-tag">
          <Sparkles size={13} aria-hidden="true" /> Estudio de publicación · Bitácora RUTEA
        </span>
      </div>

      <header className="rutea-page-hero rutea-page-hero--community">
        <img className="rutea-page-hero-bg" src={photos.volcano.src} alt="" aria-hidden="true" />
        <div className="rutea-page-hero-scrim" aria-hidden="true" />
        <div className="rutea-page-hero-inner">
          <div className="rutea-page-hero-top">
            <span className="rutea-page-hero-kicker">
              <Compass size={13} aria-hidden="true" /> Nueva publicación viajera
            </span>
          </div>
          <div className="rutea-page-hero-grid">
            <div className="rutea-page-hero-copy">
              <p className="rutea-page-hero-script">Compartí tu aventura por Costa Rica</p>
              <h1>{mode === 'photo' ? 'Publicar foto de viaje' : 'Compartir crónica de ruta'}</h1>
              <p>
                {mode === 'photo'
                  ? 'Subí tu postal, buscá el destino exacto en el catálogo y elegí si querés compartirla con la comunidad, tus amigos o guardarla privada.'
                  : 'Armá un recorrido con paradas reales de Costa Rica y compartí tus mejores consejos con otros viajeros.'}
              </p>
            </div>
          </div>
        </div>
      </header>

      <nav className="com-social-tabs pub-mode-tabs" aria-label="Tipo de publicación">
        <button
          type="button"
          className={`com-tab-btn${mode === 'photo' ? ' is-active' : ''}`}
          onClick={() => { setMode('photo'); notify('') }}
        >
          <ImagePlus size={16} aria-hidden="true" /> Foto / Postal de viaje
        </button>
        <button
          type="button"
          className={`com-tab-btn${mode === 'route' ? ' is-active' : ''}`}
          onClick={() => { setMode('route'); notify('') }}
        >
          <RouteIcon size={16} aria-hidden="true" /> Crónica de ruta
        </button>
      </nav>

      {status && (
        <div role="status" className={`tn-status-toast ${isError ? 'is-error' : ''}`}>
          {status}
        </div>
      )}

      {mode === 'photo' ? (
        <div className="pub-workspace">
          <form className="tn-card pub-form-card" onSubmit={handleSubmitPhoto}>
            <div className="tn-section-head">
              <h3><Camera size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Detalles de tu postal</h3>
            </div>

            <div className="pub-field-block">
              <label htmlFor="pub-place-search" className="tn-field-label">
                Destino fotografiado *
              </label>
              <PlaceSearchInput
                id="pub-place-search"
                places={places}
                value={photoForm.placeSlug}
                onChange={(slug) => setPhotoForm((prev) => ({ ...prev, placeSlug: slug }))}
                placeholder="Escribí el nombre del lugar (ej. Arenal, Manuel Antonio, Orosi…)"
                required
              />
            </div>

            <div className="tn-field-grid">
              <label className="tn-field">
                Foto tomada (JPG, PNG o WebP) *
                <input
                  key={photoForm.imageUrl ? 'ready' : 'empty'}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required={!photoForm.imageUrl}
                  onChange={handleFileSelect}
                />
              </label>

              <label className="tn-field">
                Fecha de la visita
                <input
                  type="date"
                  max={todayIso()}
                  value={photoForm.visitedOn}
                  onChange={(e) => setPhotoForm((prev) => ({ ...prev, visitedOn: e.target.value }))}
                />
              </label>
            </div>

            <div className="pub-field-block">
              <span className="tn-field-label">Visibilidad de la publicación</span>
              <span className={`vis-locked-pill${enforcedVisibility !== 'public' ? ' is-private' : ''}`}>
                {enforcedVisibility === 'public'
                  ? <><Globe size={15} aria-hidden="true" /> Pública — Tu perfil es público</>
                  : <><Lock size={15} aria-hidden="true" /> Privada — Tu perfil es privado</>}
              </span>
              <span className="vis-locked-hint">
                {enforcedVisibility === 'public'
                  ? 'Con cuenta pública todas tus publicaciones son públicas. Para publicar en privado, cambiá tu cuenta en Ajustes.'
                  : 'Con cuenta privada todas tus publicaciones son privadas. Para publicar para todos, cambiá tu cuenta a pública en Ajustes.'}
              </span>
            </div>

            <label className="tn-field">
              Nota o pie de foto *
              <textarea
                rows={3}
                minLength={3}
                maxLength={240}
                required
                placeholder="Ej. Amanecer despejado frente al volcán después de la caminata…"
                value={photoForm.caption}
                onChange={(e) => setPhotoForm((prev) => ({ ...prev, caption: e.target.value }))}
              />
            </label>

            <div className="pub-submit-row">
              <button type="submit" className="tn-btn tn-btn-primary pub-submit-btn" disabled={busy}>
                <CheckCircle2 size={16} aria-hidden="true" />
                {busy ? 'Publicando…' : 'Publicar foto'}
              </button>
            </div>
          </form>

          {/* Vista previa Polaroid en vivo */}
          <aside className="pub-preview-col" aria-label="Vista previa de la postal">
            <div className="pub-polaroid-card">
              <span className="pub-preview-kicker">Vista previa instantánea</span>
              <div className="pub-polaroid-frame">
                {photoForm.imageUrl ? (
                  <img src={photoForm.imageUrl} alt="Vista previa de tu postal" />
                ) : (
                  <div className="pub-polaroid-placeholder">
                    <ImagePlus size={30} aria-hidden="true" />
                    <span>Tu foto aparecerá aquí</span>
                  </div>
                )}
              </div>
              <div className="pub-polaroid-meta">
                <strong><MapPin size={14} aria-hidden="true" /> {placeNames.get(photoForm.placeSlug) || 'Elegí un destino'}</strong>
                <span><Calendar size={13} aria-hidden="true" /> {photoForm.visitedOn}</span>
              </div>
              <p className="pub-polaroid-caption">
                &ldquo;{photoForm.caption || 'Tu recuerdo se verá aquí con estilo de bitácora.'}&rdquo;
              </p>
            </div>
          </aside>
        </div>
      ) : (
        <form className="tn-card pub-form-card" onSubmit={handleSubmitRoute}>
          <div className="tn-section-head">
            <h3><RouteIcon size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Armá tu crónica de ruta</h3>
          </div>

          <div className="tn-field-grid">
            <label className="tn-field">
              Título del recorrido *
              <input
                required
                minLength={3}
                maxLength={120}
                placeholder="Ej. Cafetales y miradores de Orosi"
                value={routeForm.title}
                onChange={(e) => setRouteForm((p) => ({ ...p, title: e.target.value }))}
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
                {THEMES.map((t) => (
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

          <div className="tn-field-grid" style={{ marginTop: 12 }}>
            <div className="pub-field-block">
              <label htmlFor="pub-stop-1" className="tn-field-label">Parada 1 *</label>
              <PlaceSearchInput
                id="pub-stop-1"
                places={places}
                value={routeForm.stop1Slug}
                onChange={(slug) => setRouteForm((p) => ({ ...p, stop1Slug: slug }))}
                placeholder="Buscá la primera parada…"
                required
              />
            </div>
            <label className="tn-field">
              Consejo parada 1 (opcional)
              <input
                placeholder="Ej. Llegar temprano para ver despejado"
                value={routeForm.stop1Note}
                onChange={(e) => setRouteForm((p) => ({ ...p, stop1Note: e.target.value }))}
              />
            </label>
          </div>

          <div className="tn-field-grid" style={{ marginTop: 12 }}>
            <div className="pub-field-block">
              <label htmlFor="pub-stop-2" className="tn-field-label">Parada 2 (opcional)</label>
              <PlaceSearchInput
                id="pub-stop-2"
                places={places}
                value={routeForm.stop2Slug}
                onChange={(slug) => setRouteForm((p) => ({ ...p, stop2Slug: slug }))}
                placeholder="Buscá una segunda parada…"
              />
            </div>
            <label className="tn-field">
              Consejo parada 2 (opcional)
              <input
                placeholder="Ej. Buena soda cerca de la entrada"
                value={routeForm.stop2Note}
                onChange={(e) => setRouteForm((p) => ({ ...p, stop2Note: e.target.value }))}
              />
            </label>
          </div>

          <label className="tn-field" style={{ marginTop: 12 }}>
            Crónica y recomendaciones *
            <textarea
              rows={4}
              minLength={10}
              maxLength={1000}
              required
              placeholder="Contá qué la hace especial, mejores horas, clima o consejos de acceso…"
              value={routeForm.summary}
              onChange={(e) => setRouteForm((p) => ({ ...p, summary: e.target.value }))}
            />
          </label>

          <div className="pub-submit-row">
            <button type="submit" className="tn-btn tn-btn-primary pub-submit-btn" disabled={busy}>
              <Plus size={16} aria-hidden="true" />
              {busy ? 'Publicando…' : 'Publicar ruta'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
