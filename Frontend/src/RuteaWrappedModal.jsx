import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Award,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Heart,
  MapPin,
  Pause,
  Play,
  Route as RouteIcon,
  Share2,
  Trees,
  X,
} from 'lucide-react'
import logo from './assets/rutea-logo.svg'
import './RuteaWrappedModal.css'

const MONTHS_SHORT = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
const CHAPTERS = [
  { id: 0, code: '01 · PORTADA', short: 'Portada' },
  { id: 1, code: '02 · RITMO', short: 'Ritmo' },
  { id: 2, code: '03 · TERRITORIO', short: 'Territorio' },
  { id: 3, code: '04 · ARQUETIPO', short: 'Arquetipo' },
  { id: 4, code: '05 · POSTAL', short: 'Postal' },
  { id: 5, code: '06 · RESUMEN', short: 'Resumen' },
]

function drawWrappedPng({ year, summary, passportCode }) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Fondo verde selva profundo
  const bg = ctx.createLinearGradient(0, 0, 1080, 1920)
  bg.addColorStop(0, '#143627')
  bg.addColorStop(0.55, '#1A4432')
  bg.addColorStop(1, '#0F2A1E')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1080, 1920)

  // Postal crema editorial
  ctx.fillStyle = '#FAF6EE'
  ctx.beginPath()
  ctx.roundRect(76, 110, 928, 1700, 44)
  ctx.fill()

  ctx.strokeStyle = 'rgba(23, 63, 74, 0.16)'
  ctx.lineWidth = 3
  ctx.stroke()

  // Cabecera RUTEA + pill año
  ctx.fillStyle = '#173F4A'
  ctx.font = '800 44px Epilogue, system-ui, sans-serif'
  ctx.fillText('RUTEA', 148, 226)

  ctx.fillStyle = '#C8EF8D'
  ctx.beginPath()
  ctx.roundRect(804, 182, 134, 58, 14)
  ctx.fill()

  ctx.fillStyle = '#173F4A'
  ctx.font = '800 28px ui-monospace, monospace'
  ctx.fillText(String(year), 834, 222)

  ctx.fillStyle = '#6D7F79'
  ctx.font = '700 22px ui-monospace, monospace'
  ctx.fillText(`PASAPORTE ${passportCode}`, 148, 272)

  // Arquetipo destacado
  ctx.fillStyle = '#143A34'
  ctx.beginPath()
  ctx.roundRect(148, 330, 790, 194, 28)
  ctx.fill()

  ctx.fillStyle = '#C8EF8D'
  ctx.font = '700 22px Inter, system-ui, sans-serif'
  ctx.fillText('SELLO OFICIAL · ARQUETIPO VIAJERO', 190, 392)

  ctx.fillStyle = '#FAF6EE'
  ctx.font = '800 48px Epilogue, system-ui, sans-serif'
  ctx.fillText(summary.archetype.title, 190, 466)

  // Top 3 destinos
  ctx.fillStyle = '#6D7F79'
  ctx.font = '800 22px Inter, system-ui, sans-serif'
  ctx.fillText('TOP 3 DESTINOS', 148, 608)

  const topList = summary.topPlaces.length > 0
    ? summary.topPlaces
    : ['Volcán Arenal', 'Catarata Río Celeste', 'Manuel Antonio']

  topList.slice(0, 3).forEach((name, idx) => {
    const y = 648 + idx * 102
    ctx.fillStyle = '#F2ECE0'
    ctx.beginPath()
    ctx.roundRect(148, y, 790, 82, 18)
    ctx.fill()

    ctx.fillStyle = '#C86D4A'
    ctx.font = '800 28px Epilogue, system-ui, sans-serif'
    ctx.fillText(`0${idx + 1}`, 182, y + 52)

    ctx.fillStyle = '#173F4A'
    ctx.font = '700 30px Inter, system-ui, sans-serif'
    ctx.fillText(String(name).slice(0, 36), 250, y + 52)
  })

  // 3 métricas en fila limpia
  const metrics = [
    { val: String(summary.stats.estimatedKm), label: 'km', color: '#173F4A' },
    { val: `${summary.stats.provinces}/7`, label: 'prov.', color: '#2D6F61' },
    { val: String(summary.stampsCount), label: 'sellos', color: '#C86D4A' },
  ]
  metrics.forEach((m, idx) => {
    const x = 148 + idx * 272
    const y = 1020
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = 'rgba(23, 63, 74, 0.12)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x, y, 246, 210, 24)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = m.color
    ctx.font = '800 66px Epilogue, system-ui, sans-serif'
    ctx.fillText(m.val, x + 32, y + 116)

    ctx.fillStyle = '#5B6E68'
    ctx.font = '700 26px Inter, system-ui, sans-serif'
    ctx.fillText(m.label, x + 32, y + 166)
  })

  // Línea divisoria
  ctx.strokeStyle = 'rgba(23, 63, 74, 0.16)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(148, 1520)
  ctx.lineTo(938, 1520)
  ctx.stroke()

  // Cierre editorial centrado
  ctx.textAlign = 'center'
  ctx.fillStyle = '#5B6E68'
  ctx.font = '800 24px Inter, system-ui, sans-serif'
  ctx.fillText(summary.archetype.title.toUpperCase(), 540, 1592)

  ctx.fillStyle = '#173F4A'
  ctx.font = 'italic 54px Georgia, serif'
  ctx.fillText('Tu ruta, tu experiencia.', 540, 1668)

  ctx.fillStyle = '#2D6F61'
  ctx.font = '600 22px Inter, system-ui, sans-serif'
  ctx.fillText('RUTEA · Bitácora digital de Costa Rica', 540, 1732)

  const link = document.createElement('a')
  link.download = `rutea-wrapped-${year}.png`
  link.href = canvas.toDataURL('image/png')
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export default function RuteaWrappedModal({
  open,
  onClose,
  year,
  summary,
  passportCode = 'RUT-2026-8841',
}) {
  const [slide, setSlide] = useState(0)
  const [direction, setDirection] = useState('forward')
  const [playing, setPlaying] = useState(true)
  const [copied, setCopied] = useState(false)

  const goTo = useCallback((nextIdx) => {
    setSlide((prev) => {
      const clamped = Math.min(CHAPTERS.length - 1, Math.max(0, nextIdx))
      if (clamped === prev) return prev
      setDirection(clamped > prev ? 'forward' : 'back')
      return clamped
    })
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.()
      if (event.key === 'ArrowRight') goTo(slide + 1)
      if (event.key === 'ArrowLeft') goTo(slide - 1)
      if (event.key === ' ') {
        event.preventDefault()
        setPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose, goTo, slide])

  useEffect(() => {
    if (!open || !playing || slide >= CHAPTERS.length - 1) return undefined
    const id = window.setTimeout(() => goTo(slide + 1), 6500)
    return () => window.clearTimeout(id)
  }, [open, playing, slide, goTo])

  if (!open || !summary || typeof document === 'undefined') return null

  const maxMonthVal = Math.max(1, ...summary.monthlyCounts)
  const top3 = summary.topPlaces.length > 0
    ? summary.topPlaces.slice(0, 3)
    : ['Volcán Arenal', 'Catarata Río Celeste', 'Manuel Antonio']

  function handleShareText() {
    const text = `Mi RUTEA Wrapped ${year}: ${summary.stats.places} destinos, ${summary.stats.provinces}/7 provincias, ${summary.stats.estimatedKm} km recorridos y arquetipo "${summary.archetype.title}". RUTEA · Tu ruta, tu experiencia.`
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    }).catch(() => {})
  }

  const isTealSlide = slide === 2

  return createPortal(
    <div
      className="rw-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`RUTEA Wrapped ${year}`}
      onClick={onClose}
    >
      <div className="rw-shell" onClick={(e) => e.stopPropagation()}>
        {/* Barra superior de progreso + controles (estilo Stitch mejorado) */}
        <header className="rw-topbar">
          <div className="rw-progress-bars" aria-label={`Capítulo ${slide + 1} de ${CHAPTERS.length}`}>
            {CHAPTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={`rw-progress-seg${ch.id < slide ? ' is-done' : ''}${ch.id === slide ? ' is-active' : ''}${!playing ? ' is-paused' : ''}`}
                onClick={() => goTo(ch.id)}
                aria-label={`Ir a ${ch.short}`}
              >
                <span key={`${ch.id}-${slide === ch.id ? 'run' : 'idle'}`} />
              </button>
            ))}
          </div>

          <div className="rw-topbar-row">
            <span className="rw-topbar-title">
              RUTEA WRAPPED {year} · <strong>{slide + 1} / {CHAPTERS.length}</strong>
            </span>

            <div className="rw-topbar-actions">
              <button
                type="button"
                className="rw-glass-btn"
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                <span>{playing ? 'Pausar' : 'Reanudar'}</span>
              </button>
              <button
                type="button"
                className="rw-glass-btn"
                onClick={onClose}
              >
                <span>Cerrar</span>
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* Visor principal central con flechas laterales */}
        <div className="rw-viewer">
          <button
            type="button"
            className="rw-side-arrow"
            onClick={() => goTo(slide - 1)}
            disabled={slide === 0}
            aria-label="Capítulo anterior"
          >
            <ChevronLeft size={20} />
          </button>

          <article className={`rw-main-card${isTealSlide ? ' rw-main-card--teal' : ''}`}>
            <div key={slide} className={`rw-slide-stage rw-enter--${direction}`}>
              {slide === 0 && (
                <div className="rw-chapter rw-chapter--cover">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--lime">01 · PORTADA</span>
                    <span className="rw-ch-code">#{passportCode}</span>
                  </div>

                  <div className="rw-cover-center">
                    <div className="rw-postmark-seal rw-lead">
                      <img src={logo} alt="RUTEA" className="rw-postmark-logo" />
                      <span>EDICIÓN {year}</span>
                    </div>
                    <p className="rw-kicker rw-support">TU {year} EN COSTA RICA</p>
                    <h2 className="rw-lead">RUTEA Wrapped</h2>
                    <p className="rw-serif-quote rw-support">
                      &ldquo;Cada sendero, playa y cafetal dejó una huella en tu bitácora.&rdquo;
                    </p>
                  </div>

                  <div className="rw-cover-foot rw-deco">
                    <div>
                      <small>Bitácora oficial</small>
                      <strong>{summary.stats.places} destinos · {summary.stats.provinces}/7 provincias</strong>
                    </div>
                    <span className="rw-verified-seal" aria-hidden="true">
                      <Award size={18} />
                    </span>
                  </div>
                </div>
              )}

              {slide === 1 && (
                <div className="rw-chapter rw-chapter--rhythm">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--sky">02 · RITMO</span>
                    <RouteIcon size={16} aria-hidden="true" />
                  </div>

                  <div className="rw-rhythm-head rw-lead">
                    <span className="rw-kicker">DISTANCIA TOTAL</span>
                    <div className="rw-big-metric">
                      <strong>{summary.stats.estimatedKm}</strong>
                      <span>km recorridos</span>
                    </div>
                    <p className="rw-muted-copy">{summary.kmEquivalence}</p>
                  </div>

                  <div className="rw-bars-box rw-support" aria-label="Gráfica mensual de visitas">
                    {summary.monthlyCounts.map((count, idx) => {
                      const isPeak = idx === summary.peakMonthIndex && count > 0
                      const h = count > 0 ? Math.max(18, Math.round((count / maxMonthVal) * 100)) : 8
                      return (
                        <div key={`${MONTHS_SHORT[idx]}-${idx}`} className="rw-bar-item">
                          <div className="rw-bar-rail">
                            <span
                              className={`rw-bar-col-fill${isPeak ? ' is-peak' : ''}`}
                              style={{ height: `${h}%`, animationDelay: `${Math.min(idx * 24, 240)}ms` }}
                            />
                          </div>
                          <small>{MONTHS_SHORT[idx]}</small>
                        </div>
                      )
                    })}
                  </div>

                  <p className="rw-peak-note rw-deco">
                    {summary.peakMonthCount > 0 ? (
                      <>Tu pico fue <strong>{summary.peakMonthLabel} · {summary.peakMonthCount} {summary.peakMonthCount === 1 ? 'visita' : 'visitas'}</strong></>
                    ) : (
                      <>Registrá tu primera visita para activar tu ritmo anual</>
                    )}
                  </p>
                </div>
              )}

              {slide === 2 && (
                <div className="rw-chapter rw-chapter--territory">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--teal-soft">03 · TERRITORIO</span>
                    <MapPin size={16} aria-hidden="true" />
                  </div>

                  <div className="rw-terr-hero rw-lead">
                    <div className="rw-terr-icon" aria-hidden="true">
                      <Compass size={28} />
                    </div>
                    <span className="rw-kicker rw-kicker--light">PROVINCIA PROTAGONISTA</span>
                    <h2>{summary.topProvince?.name || 'Costa Rica'}</h2>
                    <p className="rw-terr-pct">
                      {summary.topProvince
                        ? `${summary.topProvince.percent}% de tus visitas`
                        : 'Lista para tu primera ruta'}
                    </p>
                  </div>

                  <div className="rw-terr-bars rw-support">
                    {(summary.topProvinces.length > 0 ? summary.topProvinces : [
                      { name: 'Alajuela', count: 0, percent: 0 },
                      { name: 'Puntarenas', count: 0, percent: 0 },
                      { name: 'Guanacaste', count: 0, percent: 0 },
                    ]).slice(0, 4).map((prov, idx) => (
                      <div key={prov.name} className="rw-terr-row">
                        <span>{prov.name}</span>
                        <div className="rw-terr-track">
                          <i
                            className={idx === 0 ? 'is-lime' : ''}
                            style={{ width: `${Math.max(prov.percent, prov.count > 0 ? 14 : 6)}%` }}
                          />
                        </div>
                        <strong>{prov.count}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {slide === 3 && (
                <div className="rw-chapter rw-chapter--archetype">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--mint">04 · ARQUETIPO</span>
                    <Award size={16} aria-hidden="true" />
                  </div>

                  <div className="rw-arch-seal-box rw-lead">
                    <Trees size={30} className="rw-arch-icon" aria-hidden="true" />
                    <span className="rw-kicker">SELLO OFICIAL</span>
                    <h2>{summary.archetype.title}</h2>
                    <p className="rw-muted-copy">{summary.archetype.description}</p>
                  </div>

                  <div className="rw-arch-bars rw-support">
                    {summary.categories.slice(0, 4).map((cat) => (
                      <div key={cat.key} className="rw-arch-row">
                        <div className="rw-arch-row-head">
                          <span>{cat.label}</span>
                          <strong>{cat.percent}%</strong>
                        </div>
                        <div className="rw-arch-track">
                          <i style={{ width: `${Math.max(cat.percent, 6)}%`, background: cat.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {slide === 4 && (
                <div className="rw-chapter rw-chapter--postal">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--peach">05 · POSTAL</span>
                    <Heart size={16} color="#C86D4A" aria-hidden="true" />
                  </div>

                  <div className="rw-polaroid-frame rw-lead">
                    {summary.featuredPhoto ? (
                      <>
                        <img
                          src={summary.featuredPhoto.image_url}
                          alt={summary.featuredPhoto.caption || summary.featuredPhoto.place_name}
                        />
                        <div className="rw-polaroid-meta">
                          <strong>{summary.featuredPhoto.place_name || 'Costa Rica'}</strong>
                          <span>{summary.featuredPhoto.visited_on || year}</span>
                        </div>
                      </>
                    ) : (
                      <div className="rw-polaroid-placeholder">
                        <Camera size={28} aria-hidden="true" />
                        <strong>Tu próxima postal favorita</strong>
                        <span>Subí una foto en Comunidad para enmarcarla aquí.</span>
                      </div>
                    )}
                  </div>

                  <div className="rw-rare-stamp rw-support">
                    <Award size={18} aria-hidden="true" />
                    <div>
                      <small>Sello destacado del año</small>
                      <strong>{summary.featuredStamp?.title || 'Primer Sello por Desbloquear'}</strong>
                    </div>
                  </div>
                </div>
              )}

              {slide === 5 && (
                <div className="rw-chapter rw-chapter--summary">
                  <div className="rw-summary-top rw-deco">
                    <div className="rw-summary-brand">
                      <img src={logo} alt="RUTEA" />
                      <span>RUTEA</span>
                    </div>
                    <span className="rw-year-badge">{year}</span>
                  </div>

                  <div className="rw-summary-mid rw-lead">
                    <span className="rw-kicker">TOP 3 DESTINOS</span>
                    <ol className="rw-top3-list">
                      {top3.map((place, idx) => (
                        <li key={`${place}-${idx}`}>
                          <span>{idx + 1}.</span> {place}
                        </li>
                      ))}
                    </ol>

                    <div className="rw-summary-kpis rw-support">
                      <div>
                        <strong>{summary.stats.estimatedKm}</strong>
                        <span>km</span>
                      </div>
                      <div>
                        <strong>{summary.stats.provinces}/7</strong>
                        <span>prov.</span>
                      </div>
                      <div>
                        <strong>{summary.stampsCount}</strong>
                        <span>sellos</span>
                      </div>
                    </div>
                  </div>

                  <div className="rw-summary-foot rw-deco">
                    <small>{summary.archetype.title.toUpperCase()}</small>
                    <p>Tu ruta, tu experiencia.</p>
                  </div>
                </div>
              )}
            </div>
          </article>

          <button
            type="button"
            className="rw-side-arrow"
            onClick={() => goTo(slide + 1)}
            disabled={slide === CHAPTERS.length - 1}
            aria-label="Siguiente capítulo"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        {/* Botones de acción justo debajo de la tarjeta principal */}
        <div className="rw-primary-actions">
          <button
            type="button"
            className="rw-cta-cream"
            onClick={() => drawWrappedPng({ year, summary, passportCode })}
          >
            <Download size={15} aria-hidden="true" />
            <span>Descargar postal PNG</span>
          </button>
          <button
            type="button"
            className="rw-cta-lagoon"
            onClick={handleShareText}
          >
            {copied ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
            <span>{copied ? '¡Resumen copiado!' : 'Compartir'}</span>
          </button>
        </div>

        {/* Franja inferior interactiva de 6 capítulos (referencia Stitch elevada) */}
        <section className="rw-storyboard" aria-label={`Tu Historia Completa ${year}`}>
          <div className="rw-storyboard-head">
            <div>
              <h3>Tu Historia Completa {year}</h3>
              <p>Hacé clic en cualquier postal para verla en detalle en el visor principal</p>
            </div>
            <span className="rw-chapters-badge">6 capítulos de bitácora</span>
          </div>

          <div className="rw-thumbs-grid">
            {CHAPTERS.map((ch) => {
              const isActive = ch.id === slide
              return (
                <button
                  key={ch.id}
                  type="button"
                  className={`rw-thumb${isActive ? ' is-active' : ''}${ch.id === 2 ? ' rw-thumb--teal' : ''}`}
                  onClick={() => goTo(ch.id)}
                  aria-current={isActive ? 'step' : undefined}
                >
                  <span className="rw-thumb-code">{ch.code}</span>
                  {ch.id === 0 && (
                    <div className="rw-thumb-body">
                      <strong>RUTEA Wrapped</strong>
                      <small>{summary.stats.places} destinos</small>
                    </div>
                  )}
                  {ch.id === 1 && (
                    <div className="rw-thumb-body">
                      <strong>{summary.stats.estimatedKm} km</strong>
                      <small>{summary.peakMonthCount > 0 ? `Pico: ${summary.peakMonthLabel}` : 'Ritmo anual'}</small>
                    </div>
                  )}
                  {ch.id === 2 && (
                    <div className="rw-thumb-body">
                      <strong>{summary.topProvince?.name || 'Costa Rica'}</strong>
                      <small>{summary.stats.provinces}/7 provincias</small>
                    </div>
                  )}
                  {ch.id === 3 && (
                    <div className="rw-thumb-body">
                      <strong>{summary.archetype.title}</strong>
                      <small>Tu sello viajero</small>
                    </div>
                  )}
                  {ch.id === 4 && (
                    <div className="rw-thumb-body">
                      <strong>{summary.featuredPhoto?.place_name || 'Postal del año'}</strong>
                      <small>{summary.stampsCount} sellos</small>
                    </div>
                  )}
                  {ch.id === 5 && (
                    <div className="rw-thumb-body">
                      <strong>Postal {year}</strong>
                      <small>Tu ruta, tu experiencia.</small>
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>,
    document.body,
  )
}
