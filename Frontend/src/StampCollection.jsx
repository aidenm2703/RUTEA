import { useEffect, useState } from 'react'
import { CheckCircle2, Download, Lock, MapPin, Stamp, X } from 'lucide-react'
import { api } from './services/api'
import PassportStamp from './PassportStamp'
import RuteaLoader from './RuteaLoader'
import { CUSTOM_STAMPS, STAMP_COLLECTIONS, resolveStampImage } from './data/sellosManifest'
import { triggerDropletBurst } from './utils/burst'

const STATUS_TABS = [
  { id: 'todos', label: 'Todos' },
  { id: 'conseguidos', label: 'Conseguidos' },
  { id: 'por-lograr', label: 'Por lograr' },
]

const TILTS = [-2.6, 2.1, -1.6, 2.5, -2.1, 1.8]

function downloadImageFile(src, filename) {
  const link = document.createElement('a')
  link.href = src
  link.download = `${filename}.png`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export default function StampCollection({ token, onNavigate }) {
  const [passport, setPassport] = useState(null)
  const [loading, setLoading] = useState(Boolean(token))
  const [statusFilter, setStatusFilter] = useState('todos')
  const [selectedCollection, setSelectedCollection] = useState('todos')
  const [galleryLimit, setGalleryLimit] = useState(24)
  const [detailStamp, setDetailStamp] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    api('me/passport', { token, signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setPassport(res)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err.message)
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [token])

  // Index passport earnedStamps and badges by resolved PNG src so every catalog stamp knows its real status
  const passportBySrc = new Map()
  for (const s of passport?.earnedStamps ?? []) {
    const src = resolveStampImage({
      stampId: s.id,
      category: s.category,
      title: s.title,
      actionText: s.actionText,
    })
    const prev = passportBySrc.get(src)
    if (!prev || (s.earned && !prev.earned)) {
      passportBySrc.set(src, s)
    }
  }
  for (const b of passport?.badges ?? []) {
    const src = resolveStampImage({
      stampId: b.slug,
      category: 'territorio',
      title: b.name,
      actionText: b.description || '',
    })
    if (!passportBySrc.get(src)?.earned) {
      passportBySrc.set(src, {
        id: b.slug,
        title: b.name,
        actionText: b.description || b.name,
        howToEarn: b.description || `Sello territorial: ${b.name}.`,
        category: 'territorio',
        earned: true,
        current: b.threshold || 1,
        threshold: b.threshold || 1,
      })
    }
  }

  // Deduplicate CUSTOM_STAMPS by src (e.g. avoid showing duplicate "De feria en feria")
  const seenSrc = new Set()
  const unifiedStamps = []
  for (const item of CUSTOM_STAMPS) {
    if (seenSrc.has(item.src)) continue
    seenSrc.add(item.src)
    const match = passportBySrc.get(item.src)
    unifiedStamps.push({
      id: match?.id || item.id,
      src: item.src,
      collection: item.collection,
      collectionLabel: item.collectionLabel,
      category: match?.category || item.group || 'actividad',
      title: item.title,
      subtitle: item.subtitle,
      howToEarn: match?.howToEarn || `${item.subtitle}. Completa esta actividad o visita en Costa Rica para desbloquear el sello.`,
      earned: Boolean(match?.earned),
      date: match?.date || null,
      current: match?.current ?? (match?.earned ? 1 : 0),
      threshold: match?.threshold ?? 1,
    })
  }

  const earnedCount = unifiedStamps.filter((s) => s.earned).length

  const filteredStamps = unifiedStamps.filter((stamp) => {
    if (selectedCollection !== 'todos' && stamp.collection !== selectedCollection) return false
    if (statusFilter === 'conseguidos') return stamp.earned
    if (statusFilter === 'por-lograr') return !stamp.earned
    return true
  })

  const visibleStamps = filteredStamps.slice(0, galleryLimit)

  function handleUnlockRoute(stamp) {
    setDetailStamp(null)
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
              Todos los sellos comienzan en gris con candado hasta que completes su misión en Costa Rica. Toca
              <strong> «Cómo conseguirlo»</strong> para ver la ficha y el sello a color.
            </p>
          </div>
          <button type="button" className="stamp-action-btn stamp-action-btn--primary" onClick={() => onNavigate?.('pasaporte')}>
            Registrar nueva visita
          </button>
        </div>

        {passport && (
          <div className="stamps-stats-bar">
            <div className="stamps-stat-tile">
              <strong>{earnedCount} / {unifiedStamps.length}</strong>
              <span>Sellos logrados</span>
            </div>
            <div className="stamps-stat-tile">
              <strong>{passport.progress?.provinces ?? 0} / 7</strong>
              <span>Provincias</span>
            </div>
            <div className="stamps-stat-tile">
              <strong>{passport.progress?.cantons ?? 0} / 84</strong>
              <span>Cantones</span>
            </div>
            <div className="stamps-stat-tile">
              <strong>{passport.travelStats?.tripDays ?? 0}</strong>
              <span>Días de viaje</span>
            </div>
          </div>
        )}
      </header>

      {error && <p className="panel" role="alert">{error}</p>}
      {loading && (
        <RuteaLoader
          title="Abriendo tu colección de sellos…"
          subtitle="Sincronizando sellos desbloqueados y misiones de Costa Rica"
        />
      )}

      {/* Una única barra limpia: pestañas de estado + pestaña desplegable de categorías */}
      <div className="stamps-unified-toolbar">
        <div className="stamps-filter-bar" role="tablist" aria-label="Filtrar por estado">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              className={`stamps-filter-pill ${statusFilter === tab.id ? 'is-active' : ''}`}
              onClick={() => {
                setStatusFilter(tab.id)
                setGalleryLimit(24)
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="stamps-collection-select-wrap">
          <span>Categoría:</span>
          <select
            aria-label="Filtrar sellos por categoría"
            value={selectedCollection}
            onChange={(event) => {
              setSelectedCollection(event.target.value)
              setGalleryLimit(24)
            }}
          >
            <option value="todos">Todas las categorías ({unifiedStamps.length})</option>
            {STAMP_COLLECTIONS.map((col) => (
              <option key={col.slug} value={col.slug}>
                {col.label} ({col.count})
              </option>
            ))}
          </select>
        </label>
      </div>

      {filteredStamps.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '28px' }}>
          <p style={{ margin: 0 }}>No hay sellos en esta combinación de filtros todavía.</p>
        </div>
      ) : (
        <div className="stamps-album-grid">
          {visibleStamps.map((stamp, index) => {
            const pctTarget = Math.max(1, stamp.threshold || 1)
            const pctVal = Math.min(pctTarget, stamp.current || 0)
            return (
              <article key={stamp.id} className={`stamp-card ${stamp.earned ? 'is-earned' : 'is-locked'}`}>
                <span className={`stamp-status-chip ${stamp.earned ? 'stamp-status-chip--earned' : 'stamp-status-chip--locked'}`}>
                  {stamp.earned ? <><CheckCircle2 size={11} /> Sellado</> : <><Lock size={11} /> Por lograr</>}
                </span>

                <div className="stamp-visual-wrap">
                  <PassportStamp
                    imageSrc={stamp.src}
                    stampId={stamp.id}
                    category={stamp.category}
                    title={stamp.title}
                    actionText={stamp.subtitle}
                    earned={stamp.earned}
                    tilt={TILTS[index % TILTS.length]}
                  />
                </div>

                <div className="stamp-card-info">
                  <span className="stamp-card-cat">{stamp.collectionLabel}</span>
                  <h3>{stamp.title}</h3>
                  <p>{stamp.earned ? (stamp.date ? `Conseguido el ${stamp.date}` : stamp.subtitle) : stamp.subtitle}</p>

                  {!stamp.earned && pctTarget > 1 && (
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
                          downloadImageFile(stamp.src, `sello-${stamp.id}`)
                        }}
                      >
                        <Download size={14} aria-hidden="true" /> Descargar PNG
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="stamp-action-btn stamp-action-btn--primary"
                        onClick={() => setDetailStamp(stamp)}
                      >
                        Cómo conseguirlo
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {filteredStamps.length > galleryLimit && (
        <div className="stamps-more-wrap">
          <button
            type="button"
            className="stamp-action-btn"
            onClick={() => setGalleryLimit((count) => count + 24)}
          >
            Ver más sellos ({filteredStamps.length - galleryLimit} restantes)
          </button>
        </div>
      )}

      {/* Fichita modal con la info del sello y la ilustración a color */}
      {detailStamp && (
        <div
          className="stamp-detail-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stamp-detail-title"
          onClick={() => setDetailStamp(null)}
        >
          <article className="stamp-detail-modal" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="stamp-detail-close"
              aria-label="Cerrar ficha del sello"
              onClick={() => setDetailStamp(null)}
            >
              <X size={18} />
            </button>

            <div className="stamp-detail-visual">
              <PassportStamp
                imageSrc={detailStamp.src}
                stampId={detailStamp.id}
                category={detailStamp.category}
                title={detailStamp.title}
                actionText={detailStamp.subtitle}
                earned
                tilt={-2}
              />
              <span className="stamp-detail-color-tag">Vista previa a color</span>
            </div>

            <div className="stamp-detail-body">
              <span className="stamp-card-cat">{detailStamp.collectionLabel}</span>
              <h2 id="stamp-detail-title">{detailStamp.title}</h2>
              <p className="stamp-detail-sub">{detailStamp.subtitle}</p>
              <div className="stamp-detail-how">
                <strong>¿Cómo conseguir este sello?</strong>
                <p>{detailStamp.howToEarn}</p>
              </div>
              {detailStamp.threshold > 1 && (
                <div className="stamp-progress-wrap">
                  <progress max={detailStamp.threshold} value={Math.min(detailStamp.threshold, detailStamp.current || 0)} />
                  <small>{Math.min(detailStamp.threshold, detailStamp.current || 0)} / {detailStamp.threshold}</small>
                </div>
              )}
              <div className="stamp-detail-actions">
                <button
                  type="button"
                  className="stamp-action-btn stamp-action-btn--primary"
                  onClick={() => handleUnlockRoute(detailStamp)}
                >
                  <MapPin size={14} aria-hidden="true" /> Ir a completarlo
                </button>
                <button
                  type="button"
                  className="stamp-action-btn"
                  onClick={() => setDetailStamp(null)}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </article>
        </div>
      )}
    </section>
  )
}
