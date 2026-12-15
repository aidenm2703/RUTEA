import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Award,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  MapPin,
  Pause,
  Play,
  Share2,
  Sparkles,
  X,
} from 'lucide-react'
import './RuteaWrappedModal.css'

const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const TOTAL_SLIDES = 6

function drawWrappedPng({ year, summary, passportCode }) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Fondo verde selva profundo con textura suave
  const bg = ctx.createLinearGradient(0, 0, 1080, 1920)
  bg.addColorStop(0, '#143A34')
  bg.addColorStop(0.52, '#173F4A')
  bg.addColorStop(1, '#0E2925')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1080, 1920)

  // Tarjeta interna tipo postal crema
  ctx.fillStyle = '#FAF6EE'
  ctx.beginPath()
  ctx.roundRect(76, 110, 928, 1700, 44)
  ctx.fill()

  // Borde punteado interior
  ctx.strokeStyle = 'rgba(23, 63, 74, 0.22)'
  ctx.lineWidth = 3
  ctx.setLineDash([12, 10])
  ctx.beginPath()
  ctx.roundRect(108, 142, 864, 1636, 30)
  ctx.stroke()
  ctx.setLineDash([])

  // Cabecera
  ctx.fillStyle = '#2D6F61'
  ctx.font = '700 28px Inter, system-ui, sans-serif'
  ctx.fillText(`RUTEA WRAPPED · ${year}`, 152, 224)

  ctx.fillStyle = '#C86D4A'
  ctx.font = '700 24px ui-monospace, monospace'
  ctx.fillText(passportCode, 690, 224)

  ctx.fillStyle = '#173F4A'
  ctx.font = '800 72px Epilogue, system-ui, sans-serif'
  ctx.fillText('Tu año en', 152, 336)
  ctx.fillStyle = '#2D6F61'
  ctx.fillText('Costa Rica.', 152, 418)

  // Arquetipo
  ctx.fillStyle = '#143A34'
  ctx.beginPath()
  ctx.roundRect(152, 474, 776, 152, 26)
  ctx.fill()

  ctx.fillStyle = '#FDE08D'
  ctx.font = '700 22px Inter, system-ui, sans-serif'
  ctx.fillText('TU ARQUETIPO VIAJERO', 194, 526)

  ctx.fillStyle = '#FFFDF9'
  ctx.font = '800 44px Epilogue, system-ui, sans-serif'
  ctx.fillText(summary.archetype.title, 194, 586)

  // 4 métricas clave
  const kpis = [
    { label: 'DESTINOS', value: String(summary.stats.places), color: '#2D6F61' },
    { label: 'PROVINCIAS', value: `${summary.stats.provinces}/7`, color: '#C86D4A' },
    { label: 'KILÓMETROS', value: `${summary.stats.estimatedKm} km`, color: '#C98A2B' },
    { label: 'SELLOS', value: String(summary.stampsCount), color: '#173F4A' },
  ]
  kpis.forEach((item, idx) => {
    const col = idx % 2
    const row = Math.floor(idx / 2)
    const x = 152 + col * 400
    const y = 674 + row * 214
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = 'rgba(23, 63, 74, 0.14)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x, y, 376, 186, 24)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#4B5D56'
    ctx.font = '700 22px Inter, system-ui, sans-serif'
    ctx.fillText(item.label, x + 32, y + 58)

    ctx.fillStyle = item.color
    ctx.font = '800 62px Epilogue, system-ui, sans-serif'
    ctx.fillText(item.value, x + 32, y + 138)
  })

  // Top 3 destinos
  ctx.fillStyle = '#173F4A'
  ctx.font = '800 32px Epilogue, system-ui, sans-serif'
  ctx.fillText('Destinos inolvidables', 152, 1170)

  const topList = summary.topPlaces.length > 0
    ? summary.topPlaces
    : ['Volcán Arenal · Alajuela', 'Manuel Antonio · Puntarenas', 'Tu próxima ruta por Costa Rica']

  topList.slice(0, 3).forEach((name, idx) => {
    const y = 1226 + idx * 96
    ctx.fillStyle = '#F3EDE0'
    ctx.beginPath()
    ctx.roundRect(152, y, 776, 76, 18)
    ctx.fill()

    ctx.fillStyle = '#C86D4A'
    ctx.font = '800 28px Epilogue, system-ui, sans-serif'
    ctx.fillText(`0${idx + 1}`, 184, y + 48)

    ctx.fillStyle = '#173F4A'
    ctx.font = '600 28px Inter, system-ui, sans-serif'
    ctx.fillText(String(name).slice(0, 38), 252, y + 48)
  })

  // Pie de marca
  ctx.fillStyle = '#173F4A'
  ctx.font = '800 42px Epilogue, system-ui, sans-serif'
  ctx.fillText('RUTEA', 152, 1656)

  ctx.fillStyle = '#2D6F61'
  ctx.font = 'italic 34px Georgia, serif'
  ctx.fillText('Tu ruta, tu experiencia.', 152, 1708)

  ctx.fillStyle = '#6D7F79'
  ctx.font = '600 22px Inter, system-ui, sans-serif'
  ctx.fillText('Bitácora digital de Costa Rica · 7 provincias · 84 cantones', 152, 1752)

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
  passportCode = 'RUT-2026-0482',
}) {
  const [slide, setSlide] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.()
      if (event.key === 'ArrowRight') setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1))
      if (event.key === 'ArrowLeft') setSlide((s) => Math.max(0, s - 1))
      if (event.key === ' ') {
        event.preventDefault()
        setPlaying((p) => !p)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    if (!open || !playing || slide >= TOTAL_SLIDES - 1) return undefined
    const id = window.setTimeout(() => {
      setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1))
    }, 6500)
    return () => window.clearTimeout(id)
  }, [open, playing, slide])

  if (!open || !summary || typeof document === 'undefined') return null

  const maxMonthVal = Math.max(1, ...summary.monthlyCounts)

  function handleShareText() {
    const text = `Mi RUTEA Wrapped ${year}: ${summary.stats.places} destinos, ${summary.stats.provinces}/7 provincias, ${summary.stats.estimatedKm} km recorridos y arquetipo "${summary.archetype.title}". RUTEA · Tu ruta, tu experiencia.`
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    }).catch(() => {})
  }

  return createPortal(
    <div
      className="rw-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`RUTEA Wrapped ${year}`}
      onClick={onClose}
    >
      <div className="rw-stage" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="rw-nav-arrow rw-nav-arrow--prev"
          onClick={() => setSlide((s) => Math.max(0, s - 1))}
          disabled={slide === 0}
          aria-label="Diapositiva anterior"
        >
          <ChevronLeft size={24} />
        </button>

        <article className={`rw-card rw-card--slide-${slide}`}>
          {/* Barras superiores de progreso tipo historia */}
          <div className="rw-progress-bars" aria-label={`Diapositiva ${slide + 1} de ${TOTAL_SLIDES}`}>
            {Array.from({ length: TOTAL_SLIDES }, (_, idx) => (
              <button
                key={idx}
                type="button"
                className={`rw-progress-seg${idx < slide ? ' is-done' : ''}${idx === slide ? ' is-active' : ''}`}
                onClick={() => setSlide(idx)}
                aria-label={`Ir a historia ${idx + 1}`}
              >
                <span />
              </button>
            ))}
          </div>

          <header className="rw-card-top">
            <span className="rw-brand-pill">
              <Sparkles size={13} aria-hidden="true" /> RUTEA Wrapped · {year}
            </span>
            <div className="rw-top-controls">
              <button
                type="button"
                className="rw-icon-btn"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Pausar presentación' : 'Reanudar presentación'}
                title={playing ? 'Pausar' : 'Reanudar'}
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button
                type="button"
                className="rw-icon-btn"
                onClick={onClose}
                aria-label="Cerrar RUTEA Wrapped"
                title="Cerrar"
              >
                <X size={16} />
              </button>
            </div>
          </header>

          <div className="rw-slide-body" key={slide}>
            {slide === 0 && (
              <div className="rw-slide rw-slide--cover">
                <div className="rw-stamp-seal">
                  <span>CR</span>
                  <strong>{String(year).slice(-2)}</strong>
                </div>
                <p className="rw-eyebrow">PASAPORTE N° {passportCode}</p>
                <h2>Tu {year} en Costa Rica</h2>
                <p className="rw-serif-lead">
                  &ldquo;Cada sendero, playa y café dejó una huella en tu bitácora.&rdquo;
                </p>
                <div className="rw-cover-pills">
                  <span><strong>{summary.stats.places}</strong> destinos</span>
                  <span><strong>{summary.stats.visits}</strong> visitas</span>
                  <span><strong>{summary.stats.provinces}/7</strong> provincias</span>
                </div>
              </div>
            )}

            {slide === 1 && (
              <div className="rw-slide rw-slide--km">
                <p className="rw-eyebrow">KILÓMETROS Y RITMO ANUAL</p>
                <div className="rw-giant-num">
                  <strong>{summary.stats.estimatedKm}</strong>
                  <span>km recorridos</span>
                </div>
                <p className="rw-subcopy">{summary.kmEquivalence}</p>
                <div className="rw-mini-bars" aria-label="Visitas por mes">
                  {summary.monthlyCounts.map((count, idx) => (
                    <div key={MONTHS_SHORT[idx]} className="rw-mini-bar-col">
                      <div className="rw-mini-bar-track">
                        <span
                          className={`rw-mini-bar-fill${idx === summary.peakMonthIndex && count > 0 ? ' is-peak' : ''}`}
                          style={{ height: `${Math.max(count > 0 ? 18 : 6, (count / maxMonthVal) * 100)}%` }}
                        />
                      </div>
                      <small>{MONTHS_SHORT[idx].slice(0, 1)}</small>
                    </div>
                  ))}
                </div>
                <p className="rw-highlight-chip">
                  {summary.peakMonthCount > 0
                    ? `Tu mes más aventurero fue ${summary.peakMonthLabel} (${summary.peakMonthCount} visitas)`
                    : 'Registrá tus primeras visitas para encender tu ritmo mensual'}
                </p>
              </div>
            )}

            {slide === 2 && (
              <div className="rw-slide rw-slide--province">
                <p className="rw-eyebrow">PROVINCIA PROTAGONISTA</p>
                <div className="rw-prov-hero">
                  <MapPin size={26} aria-hidden="true" />
                  <h2>{summary.topProvince?.name || 'Costa Rica te espera'}</h2>
                </div>
                <p className="rw-subcopy">
                  {summary.topProvince
                    ? `Concentró el ${summary.topProvince.percent}% de tus visitas del ${year} (${summary.topProvince.count} registros).`
                    : 'Aún no registrás visitas por provincia este año. ¡Tu primera expedición está a un clic!'}
                </p>
                <div className="rw-rank-list">
                  {(summary.topProvinces.length > 0 ? summary.topProvinces : [
                    { name: 'Alajuela', count: 0, percent: 0 },
                    { name: 'Guanacaste', count: 0, percent: 0 },
                    { name: 'Puntarenas', count: 0, percent: 0 },
                  ]).slice(0, 4).map((prov) => (
                    <div key={prov.name} className="rw-rank-row">
                      <span>{prov.name}</span>
                      <div className="rw-rank-track">
                        <i style={{ width: `${Math.max(prov.percent, prov.count > 0 ? 12 : 4)}%` }} />
                      </div>
                      <strong>{prov.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {slide === 3 && (
              <div className="rw-slide rw-slide--archetype">
                <p className="rw-eyebrow">TU ARQUETIPO VIAJERO</p>
                <div className="rw-archetype-badge">
                  <Compass size={32} aria-hidden="true" />
                </div>
                <h2>{summary.archetype.title}</h2>
                <p className="rw-subcopy">{summary.archetype.description}</p>
                <div className="rw-cat-bars">
                  {summary.categories.slice(0, 4).map((cat) => (
                    <div key={cat.label} className="rw-cat-row">
                      <span>{cat.label}</span>
                      <strong>{cat.percent}%</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {slide === 4 && (
              <div className="rw-slide rw-slide--memories">
                <p className="rw-eyebrow">SELLO Y POSTAL DEL AÑO</p>
                <div className="rw-memory-stamp">
                  <Award size={20} aria-hidden="true" />
                  <div>
                    <small>Sello destacado</small>
                    <strong>{summary.featuredStamp?.title || 'Primer Sello por Desbloquear'}</strong>
                  </div>
                </div>
                {summary.featuredPhoto ? (
                  <figure className="rw-polaroid">
                    <img src={summary.featuredPhoto.image_url} alt={summary.featuredPhoto.caption || summary.featuredPhoto.place_name} />
                    <figcaption>
                      <strong>{summary.featuredPhoto.place_name || 'Costa Rica'}</strong>
                      <span>{summary.featuredPhoto.visited_on || year}</span>
                    </figcaption>
                  </figure>
                ) : (
                  <div className="rw-polaroid rw-polaroid--empty">
                    <Camera size={28} aria-hidden="true" />
                    <p>Subí tu primera postal en Comunidad para verla enmarcada aquí.</p>
                  </div>
                )}
              </div>
            )}

            {slide === 5 && (
              <div className="rw-slide rw-slide--summary">
                <p className="rw-eyebrow">POSTAL RESUMEN · {year}</p>
                <div className="rw-postcard-final">
                  <div className="rw-postcard-head">
                    <strong>RUTEA</strong>
                    <span>{passportCode}</span>
                  </div>
                  <h3>{summary.archetype.title}</h3>
                  <div className="rw-postcard-grid">
                    <div><span>Destinos</span><strong>{summary.stats.places}</strong></div>
                    <div><span>Provincias</span><strong>{summary.stats.provinces}/7</strong></div>
                    <div><span>Kilómetros</span><strong>{summary.stats.estimatedKm} km</strong></div>
                    <div><span>Sellos</span><strong>{summary.stampsCount}</strong></div>
                  </div>
                  <p className="rw-postcard-motto">Tu ruta, tu experiencia.</p>
                </div>

                <div className="rw-final-actions">
                  <button
                    type="button"
                    className="rw-action-btn rw-action-btn--primary"
                    onClick={() => drawWrappedPng({ year, summary, passportCode })}
                  >
                    <Download size={16} aria-hidden="true" /> Descargar postal PNG
                  </button>
                  <button
                    type="button"
                    className="rw-action-btn"
                    onClick={handleShareText}
                  >
                    <Share2 size={15} aria-hidden="true" /> {copied ? '¡Resumen copiado!' : 'Compartir'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <footer className="rw-card-foot">
            <button
              type="button"
              className="rw-foot-btn"
              onClick={() => setSlide((s) => Math.max(0, s - 1))}
              disabled={slide === 0}
            >
              Anterior
            </button>
            <span className="rw-foot-step">{slide + 1} / {TOTAL_SLIDES}</span>
            {slide < TOTAL_SLIDES - 1 ? (
              <button
                type="button"
                className="rw-foot-btn rw-foot-btn--next"
                onClick={() => setSlide((s) => s + 1)}
              >
                Siguiente
              </button>
            ) : (
              <button
                type="button"
                className="rw-foot-btn rw-foot-btn--next"
                onClick={onClose}
              >
                Finalizar
              </button>
            )}
          </footer>
        </article>

        <button
          type="button"
          className="rw-nav-arrow rw-nav-arrow--next"
          onClick={() => setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1))}
          disabled={slide === TOTAL_SLIDES - 1}
          aria-label="Siguiente diapositiva"
        >
          <ChevronRight size={24} />
        </button>
      </div>
    </div>,
    document.body,
  )
}
