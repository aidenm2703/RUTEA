import { useEffect, useState } from 'react'
import { Award, CheckCircle2, Compass, Download, Lock, MapPin, Navigation, Stamp, Utensils } from 'lucide-react'
import { api } from './services/api'
import PassportStamp from './PassportStamp'
import { CUSTOM_STAMPS, STAMP_COLLECTIONS, resolveStampImage } from './data/sellosManifest'
import { triggerDropletBurst } from './utils/burst'

const CATEGORY_TABS = [
  { id: 'todos', label: 'Todos', icon: Stamp },
  { id: 'conseguidos', label: 'Conseguidos', icon: CheckCircle2 },
  { id: 'lugar', label: 'Lugares emblemáticos', icon: MapPin },
  { id: 'gastronomia', label: 'Comida típica', icon: Utensils },
  { id: 'actividad', label: 'Actividades', icon: Compass },
  { id: 'viaje', label: 'Tiempos de viaje', icon: Navigation },
  { id: 'territorio', label: 'Territorio', icon: Award },
]

const CATEGORY_LABELS = {
  lugar: 'Lugar visitado',
  gastronomia: 'Comida típica',
  actividad: 'Actividad en ruta',
  viaje: 'Tiempo de viaje',
  territorio: 'Territorio C.R.',
  comunidad: 'Comunidad',
}

const TILTS = [-2.6, 2.1, -1.6, 2.5, -2.1, 1.8]

function downloadImageFile(src, filename) {
  const link = document.createElement('a')
  link.href = src
  link.download = `${filename}.png`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

function StampCardItem({ stamp, index, onAction }) {
  const tilt = TILTS[index % TILTS.length]
  const pctTarget = Math.max(1, stamp.threshold || 1)
  const pctVal = Math.min(pctTarget, stamp.current || 0)
  const imgSrc = resolveStampImage({
    stampId: stamp.id,
    category: stamp.category,
    title: stamp.title,
    actionText: stamp.actionText,
  })

  return (
    <article className={`stamp-card ${stamp.earned ? 'is-earned' : 'is-locked'}`}>
      <span className={`stamp-status-chip ${stamp.earned ? 'stamp-status-chip--earned' : 'stamp-status-chip--locked'}`}>
        {stamp.earned ? <><CheckCircle2 size={11} /> Sellado</> : <><Lock size={11} /> Por lograr</>}
      </span>

      <div className="stamp-visual-wrap">
        <PassportStamp
          imageSrc={imgSrc}
          stampId={stamp.id}
          category={stamp.category}
          title={stamp.title}
          actionText={stamp.actionText}
          earned={stamp.earned}
          tilt={tilt}
        />
      </div>

      <div className="stamp-card-info">
        <span className="stamp-card-cat">{CATEGORY_LABELS[stamp.category] || 'Sello RUTEA'}</span>
        <h3>{stamp.actionText}</h3>
        <p>{stamp.earned ? (stamp.date ? `Conseguido el ${stamp.date}` : 'Logro sellado en tu pasaporte.') : stamp.howToEarn}</p>

        {!stamp.earned && (
          <div className="stamp-progress-wrap">
            <progress max={pctTarget} value={pctVal} />
            <small>{pctVal}/{pctTarget}</small>
          </div>
        )}

        <div className="stamp-card-actions">
          {stamp.earned ? (
            <button
              type="button"
              className="stamp-action-btn"
              onClick={(event) => {
                triggerDropletBurst(event, 'stamp', { count: 16, radius: 58 })
                downloadImageFile(imgSrc, `sello-${stamp.id}`)
              }}
            >
              <Download size={14} aria-hidden="true" /> Descargar PNG
            </button>
          ) : (
            <button
              type="button"
              className="stamp-action-btn stamp-action-btn--primary"
              onClick={() => onAction?.(stamp)}
            >
              {stamp.category === 'viaje' ? 'Ir a Mis Viajes' : stamp.category === 'comunidad' ? 'Ir a Adónde ir' : 'Cómo conseguirlo'}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export default function StampCollection({ token, onNavigate }) {
  const [passport, setPassport] = useState(null)
  const [filter, setFilter] = useState('todos')
  const [galleryCollection, setGalleryCollection] = useState('todos')
  const [galleryLimit, setGalleryLimit] = useState(24)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    api('me/passport', { token, signal: controller.signal })
      .then(setPassport)
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message)
      })
    return () => controller.abort()
  }, [token])

  const allStamps = passport?.earnedStamps ?? []
  const earnedCount = allStamps.filter((s) => s.earned).length
  const visible = allStamps.filter((stamp) => {
    if (filter === 'todos') return true
    if (filter === 'conseguidos') return stamp.earned
    return stamp.category === filter
  })

  const filteredGallery =
    galleryCollection === 'todos'
      ? CUSTOM_STAMPS
      : CUSTOM_STAMPS.filter((s) => s.collection === galleryCollection)
  const visibleGallery = filteredGallery.slice(0, galleryLimit)

  function handleUnlockRoute(stamp) {
    if (!onNavigate) return
    if (stamp.category === 'viaje') onNavigate('viajes')
    else if (stamp.category === 'gastronomia') onNavigate('explorar', { category: 'restaurant' })
    else if (stamp.id === 'sello-sendero-vivo') onNavigate('explorar', { category: 'nature' })
    else if (stamp.id === 'sello-memoria-cultural') onNavigate('explorar', { category: 'culture' })
    else if (stamp.id === 'sello-turismo-accesible') onNavigate('explorar', { accessibleOnly: true })
    else onNavigate('pasaporte')
  }

  return (
    <section aria-labelledby="stamps-page-title">
      <header className="stamps-header">
        <div className="stamps-header-top">
          <div>
            <p className="eyebrow"><Stamp size={15} aria-hidden="true" /> Colección Oficial · Pasaporte Digital</p>
            <h1 id="stamps-page-title">Sellos de tu bitácora</h1>
            <p>
              Cada sello registra algo real que hiciste en Costa Rica: lugares que visitaste, comidas típicas que probaste,
              actividades culturales o naturales y días acumulados en ruta.
            </p>
          </div>
          <button type="button" className="stamp-action-btn stamp-action-btn--primary" onClick={() => onNavigate?.('pasaporte')}>
            Registrar nueva visita
          </button>
        </div>

        {passport && (
          <div className="stamps-stats-bar">
            <div className="stamps-stat-tile">
              <strong>{earnedCount} / {allStamps.length}</strong>
              <span>Logros sellados</span>
            </div>
            <div className="stamps-stat-tile">
              <strong>{CUSTOM_STAMPS.length}</strong>
              <span>Sellos ilustrados</span>
            </div>
            <div className="stamps-stat-tile">
              <strong>{passport.progress?.provinces ?? 0} / 7</strong>
              <span>Provincias</span>
            </div>
            <div className="stamps-stat-tile">
              <strong>{passport.travelStats?.tripDays ?? 0}</strong>
              <span>Días de viaje</span>
            </div>
          </div>
        )}
      </header>

      {error && <p className="panel" role="alert">{error}</p>}

      {allStamps.length > 0 && (
        <>
          <div className="stamps-filter-bar" role="tablist" aria-label="Filtrar logros del pasaporte">
            {CATEGORY_TABS.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  className={`stamps-filter-pill ${filter === tab.id ? 'is-active' : ''}`}
                  onClick={() => setFilter(tab.id)}
                >
                  <Icon size={14} aria-hidden="true" /> {tab.label}
                </button>
              )
            })}
          </div>

          <div className="stamps-album-grid">
            {visible.map((stamp, index) => (
              <StampCardItem key={stamp.id} stamp={stamp} index={index} onAction={handleUnlockRoute} />
            ))}
          </div>
        </>
      )}

      {passport?.badges?.length > 0 && (
        <div className="stamps-gallery-section">
          <div className="stamps-gallery-head">
            <div>
              <h2>Sellos territoriales obtenidos</h2>
              <p>Sellos de tu avance por cantones y provincias de Costa Rica.</p>
            </div>
          </div>
          <div className="stamps-album-grid">
            {passport.badges.map((badge, idx) => (
              <article key={badge.slug} className="stamp-card is-earned">
                <div className="stamp-visual-wrap">
                  <PassportStamp
                    stampId={badge.slug}
                    category="territorio"
                    title={badge.name}
                    actionText={badge.description || 'Sello obtenido'}
                    earned
                    tilt={TILTS[idx % TILTS.length]}
                  />
                </div>
                <div className="stamp-card-info">
                  <span className="stamp-card-cat">Sello territorial</span>
                  <h3>{badge.name}</h3>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Galería completa de los 126 sellos ilustrados de la carpeta Sellos/ */}
      <div className="stamps-gallery-section">
        <div className="stamps-gallery-head">
          <div>
            <h2>Catálogo completo de sellos RUTEA ({CUSTOM_STAMPS.length})</h2>
            <p>Explora las 11 colecciones filatélicas ilustradas y descarga tus favoritos en PNG.</p>
          </div>
        </div>

        <div className="stamps-filter-bar" role="tablist" aria-label="Filtrar colecciones de sellos">
          <button
            type="button"
            role="tab"
            aria-selected={galleryCollection === 'todos'}
            className={`stamps-filter-pill ${galleryCollection === 'todos' ? 'is-active' : ''}`}
            onClick={() => {
              setGalleryCollection('todos')
              setGalleryLimit(24)
            }}
          >
            Todos ({CUSTOM_STAMPS.length})
          </button>
          {STAMP_COLLECTIONS.map((col) => (
            <button
              key={col.slug}
              type="button"
              role="tab"
              aria-selected={galleryCollection === col.slug}
              className={`stamps-filter-pill ${galleryCollection === col.slug ? 'is-active' : ''}`}
              onClick={() => {
                setGalleryCollection(col.slug)
                setGalleryLimit(24)
              }}
            >
              {col.label} ({col.count})
            </button>
          ))}
        </div>

        <div className="stamps-album-grid">
          {visibleGallery.map((item, idx) => (
            <article key={item.id} className="stamp-card is-earned">
              <div className="stamp-visual-wrap">
                <PassportStamp
                  imageSrc={item.src}
                  title={item.title}
                  actionText={item.collectionLabel}
                  earned
                  tilt={TILTS[idx % TILTS.length]}
                />
              </div>
              <div className="stamp-card-info">
                <span className="stamp-card-cat">{item.collectionLabel}</span>
                <h3>{item.title}</h3>
                {item.subtitle && <p className="stamp-card-how">{item.subtitle}</p>}
                <div className="stamp-card-actions">
                  <button
                    type="button"
                    className="stamp-action-btn"
                    onClick={(event) => {
                      triggerDropletBurst(event, 'stamp', { count: 14, radius: 52 })
                      downloadImageFile(item.src, item.id)
                    }}
                  >
                    <Download size={14} aria-hidden="true" /> Descargar PNG
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {filteredGallery.length > galleryLimit && (
          <div className="stamps-more-wrap">
            <button
              type="button"
              className="stamp-action-btn"
              onClick={() => setGalleryLimit((count) => count + 24)}
            >
              Ver más sellos ({filteredGallery.length - galleryLimit} restantes)
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
