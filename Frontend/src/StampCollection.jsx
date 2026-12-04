import { useEffect, useRef, useState } from 'react'
import { Award, CheckCircle2, Compass, Download, Lock, MapPin, Navigation, Stamp, Utensils } from 'lucide-react'
import { api } from './services/api'
import PassportStamp from './PassportStamp'
import AchievementBadge from './AchievementBadge'
import { downloadStampPng } from './postcard'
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

const TILTS = [-3.2, 2.4, -1.8, 3.1, -2.5, 1.9]

function StampCardItem({ stamp, index, onAction }) {
  const svgRef = useRef(null)
  const tilt = TILTS[index % TILTS.length]
  const pctTarget = Math.max(1, stamp.threshold || 1)
  const pctVal = Math.min(pctTarget, stamp.current || 0)

  return (
    <article className={`stamp-card ${stamp.earned ? 'is-earned' : 'is-locked'}`}>
      <span className={`stamp-status-chip ${stamp.earned ? 'stamp-status-chip--earned' : 'stamp-status-chip--locked'}`}>
        {stamp.earned ? <><CheckCircle2 size={11} /> Sellado</> : <><Lock size={11} /> Por lograr</>}
      </span>

      <div className="stamp-visual-wrap">
        <PassportStamp
          svgRef={svgRef}
          shape={stamp.shape}
          tone={stamp.tone}
          topLabel={stamp.topLabel}
          title={stamp.title}
          actionText={stamp.actionText}
          bottomLabel={stamp.bottomLabel}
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
                downloadStampPng(svgRef.current, `sello-${stamp.id}`)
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
            <Stamp size={15} aria-hidden="true" /> Registrar nueva visita
          </button>
        </div>

        <div className="stamps-stats-bar">
          <div className="stamps-stat-tile">
            <span>Sellos conseguidos</span>
            <strong>{earnedCount} / {allStamps.length || 11}</strong>
          </div>
          <div className="stamps-stat-tile">
            <span>Lugares visitados</span>
            <strong>{passport?.progress?.places ?? 0}</strong>
          </div>
          <div className="stamps-stat-tile">
            <span>Días de viaje</span>
            <strong>{passport?.travelStats?.tripDays ?? 0} días</strong>
          </div>
          <div className="stamps-stat-tile">
            <span>Provincias selladas</span>
            <strong>{passport?.progress?.provinces ?? 0} / 7</strong>
          </div>
        </div>
      </header>

      {error && <p className="field-note" role="alert">{error}</p>}
      {!passport && !error && <p role="status">Cargando tu libreta de sellos…</p>}

      {passport?.badges?.length > 0 && <section className="panel" aria-labelledby="earned-badges-title" style={{ margin: '16px 0' }}>
        <h2 id="earned-badges-title">Insignias desbloqueadas</h2>
        <p>Cada insignia tiene su propia marca gráfica y queda guardada en tu pasaporte.</p>
        <div className="achievement-badge-grid">{passport.badges.map((badge) => <AchievementBadge key={badge.slug} badge={badge} />)}</div>
      </section>}

      {passport && (
        <>
          <div className="stamps-filter-bar" role="group" aria-label="Filtrar sellos">
            {CATEGORY_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="stamps-filter-pill"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                <Icon size={14} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="panel">
              <p>
                {filter === 'conseguidos'
                  ? 'Todavía no tenés sellos desbloqueados. Registrá tu primera visita o planificá un viaje para estrenar tinta en tu pasaporte.'
                  : 'Aún no tenés sellos en esta categoría. ¡Visitá un lugar o completá una actividad para conseguir el primero!'}
              </p>
              <button type="button" onClick={() => onNavigate?.('explorar')}>Explorar destinos</button>
            </div>
          ) : (
            <div className="stamps-album-grid">
              {visible.map((stamp, idx) => (
                <StampCardItem key={stamp.id} stamp={stamp} index={idx} onAction={handleUnlockRoute} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}
