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
  Sparkles,
  Trees,
  X,
} from 'lucide-react'
import logo from './assets/rutea-logo.svg'
import { photos } from './media'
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

// Tema visual, fotografía y sticker personalizado según el arquetipo real de cada usuario
const ARCHETYPE_THEMES = {
  'Guardabosques de Altura': {
    id: 'forest',
    bgImage: photos.volcano.src,
    sticker: '/stickers/morpho-azul.png',
    accent: '#C8EF8D',
    accentDeep: '#1E5B46',
    tagline: 'Volcanes, senderos y bosque nuboso',
  },
  'Cazador de Atardeceres': {
    id: 'sunset',
    bgImage: photos.beach.src,
    sticker: '/stickers/arco-atardecer.png',
    accent: '#FDE08D',
    accentDeep: '#9C4828',
    tagline: 'Brisa marina, Pacífico y Caribe',
  },
  'Explorador Gastronómico': {
    id: 'coffee',
    bgImage: photos.ginger.src,
    sticker: '/stickers/cafe-tazas.png',
    accent: '#F6C270',
    accentDeep: '#7A3E24',
    tagline: 'Café de altura, sodas y sabores ticos',
  },
  'Guardián Cultural': {
    id: 'culture',
    bgImage: photos.national.src,
    sticker: '/stickers/marimba.png',
    accent: '#E2C4F6',
    accentDeep: '#4B2D6E',
    tagline: 'Historia viva, museos y patrimonio',
  },
  'Pionero de Bitácora': {
    id: 'pioneer',
    bgImage: photos.forest.src,
    sticker: '/stickers/costa-rica.png',
    accent: '#C8EF8D',
    accentDeep: '#173F4A',
    tagline: 'Tu primera gran expedición por Costa Rica',
  },
}

function getInitials(name) {
  return String(name || 'CR')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'CR'
}

function useCountUp(target, active, durationMs = 680) {
  const numeric = Number(target) || 0
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!active) return undefined
    let frame = 0
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / durationMs)
      const eased = 1 - ((1 - progress) ** 3)
      setValue(Math.round(numeric * eased))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [numeric, active, durationMs])

  return active ? value : numeric
}

function drawWrappedPng({ year, summary, traveler, passportCode, theme }) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const bg = ctx.createLinearGradient(0, 0, 1080, 1920)
  bg.addColorStop(0, '#102B22')
  bg.addColorStop(0.5, theme.accentDeep)
  bg.addColorStop(1, '#0B1F19')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1080, 1920)

  // Tarjeta postal crema editorial
  ctx.fillStyle = '#FAF6EE'
  ctx.beginPath()
  ctx.roundRect(72, 104, 936, 1712, 46)
  ctx.fill()

  ctx.strokeStyle = 'rgba(23, 63, 74, 0.16)'
  ctx.lineWidth = 3
  ctx.stroke()

  // Cabecera RUTEA + año
  ctx.fillStyle = '#173F4A'
  ctx.font = '800 44px Epilogue, system-ui, sans-serif'
  ctx.fillText('RUTEA', 142, 218)

  ctx.fillStyle = theme.accent
  ctx.beginPath()
  ctx.roundRect(802, 174, 138, 60, 14)
  ctx.fill()

  ctx.fillStyle = '#173F4A'
  ctx.font = '800 28px ui-monospace, monospace'
  ctx.fillText(String(year), 834, 214)

  // Nombre del viajero personalizado
  ctx.fillStyle = '#2D6F61'
  ctx.font = '700 24px Inter, system-ui, sans-serif'
  ctx.fillText(`BITÁCORA DE ${String(traveler.name || 'EXPLORADOR').toUpperCase()}`, 142, 274)

  ctx.fillStyle = '#6D7F79'
  ctx.font = '600 20px ui-monospace, monospace'
  ctx.fillText(`PASAPORTE ${passportCode}${traveler.homeProvince ? ` · ${traveler.homeProvince}` : ''}`, 142, 312)

  // Sello de arquetipo
  ctx.fillStyle = '#143A34'
  ctx.beginPath()
  ctx.roundRect(142, 358, 796, 206, 28)
  ctx.fill()

  ctx.fillStyle = theme.accent
  ctx.font = '700 21px Inter, system-ui, sans-serif'
  ctx.fillText('TU ARQUETIPO VIAJERO', 184, 418)

  ctx.fillStyle = '#FAF6EE'
  ctx.font = '800 48px Epilogue, system-ui, sans-serif'
  ctx.fillText(summary.archetype.title, 184, 488)

  ctx.fillStyle = 'rgba(250, 246, 238, 0.78)'
  ctx.font = '500 23px Inter, system-ui, sans-serif'
  ctx.fillText(theme.tagline, 184, 532)

  // Top 3 destinos reales
  ctx.fillStyle = '#6D7F79'
  ctx.font = '800 22px Inter, system-ui, sans-serif'
  ctx.fillText(summary.topPlaces.length > 0 ? 'TUS DESTINOS FAVORITOS' : 'PRÓXIMAS METAS EN COSTA RICA', 142, 646)

  const topList = summary.topPlaces.length > 0
    ? summary.topPlaces
    : ['Registra tu primera visita en Mi pasaporte', 'Colecciona sellos por las 7 provincias', 'Comparte tus postales en Comunidad']

  topList.slice(0, 3).forEach((name, idx) => {
    const y = 686 + idx * 102
    ctx.fillStyle = '#F2ECE0'
    ctx.beginPath()
    ctx.roundRect(142, y, 796, 82, 18)
    ctx.fill()

    ctx.fillStyle = '#C86D4A'
    ctx.font = '800 28px Epilogue, system-ui, sans-serif'
    ctx.fillText(`0${idx + 1}`, 176, y + 52)

    ctx.fillStyle = '#173F4A'
    ctx.font = '700 28px Inter, system-ui, sans-serif'
    ctx.fillText(String(name).slice(0, 38), 244, y + 52)
  })

  // 3 métricas clave
  const metrics = [
    { val: String(summary.stats.estimatedKm), label: 'km recorridos', color: '#173F4A' },
    { val: `${summary.stats.provinces}/7`, label: 'provincias', color: '#2D6F61' },
    { val: String(summary.stampsCount), label: 'sellos', color: '#C86D4A' },
  ]
  metrics.forEach((m, idx) => {
    const x = 142 + idx * 274
    const y = 1060
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = 'rgba(23, 63, 74, 0.14)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x, y, 248, 214, 24)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = m.color
    ctx.font = '800 62px Epilogue, system-ui, sans-serif'
    ctx.fillText(m.val, x + 28, y + 114)

    ctx.fillStyle = '#5B6E68'
    ctx.font = '700 24px Inter, system-ui, sans-serif'
    ctx.fillText(m.label, x + 28, y + 168)
  })

  // Pie editorial
  ctx.strokeStyle = 'rgba(23, 63, 74, 0.16)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(142, 1528)
  ctx.lineTo(938, 1528)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#5B6E68'
  ctx.font = '800 24px Inter, system-ui, sans-serif'
  ctx.fillText(`${String(traveler.name || 'Explorador').toUpperCase()} · ${year}`, 540, 1596)

  ctx.fillStyle = '#173F4A'
  ctx.font = 'italic 56px Georgia, serif'
  ctx.fillText('Tu ruta, tu experiencia.', 540, 1674)

  ctx.fillStyle = '#2D6F61'
  ctx.font = '600 22px Inter, system-ui, sans-serif'
  ctx.fillText('RUTEA · Bitácora digital de Costa Rica', 540, 1738)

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
  traveler = { name: 'Explorador RUTEA', avatar: '', homeProvince: '' },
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
    const id = window.setTimeout(() => goTo(slide + 1), 6800)
    return () => window.clearTimeout(id)
  }, [open, playing, slide, goTo])

  const animatedKm = useCountUp(summary?.stats?.estimatedKm ?? 0, open && slide === 1, 720)
  const animatedProvPct = useCountUp(summary?.topProvince?.percent ?? 0, open && slide === 2, 680)

  if (!open || !summary || typeof document === 'undefined') return null

  const theme = ARCHETYPE_THEMES[summary.archetype.title] || ARCHETYPE_THEMES['Pionero de Bitácora']
  const firstName = String(traveler.name || 'Explorador').trim().split(/\s+/)[0] || 'Explorador'
  const maxMonthVal = Math.max(1, ...summary.monthlyCounts)
  const hasVisits = summary.stats.visits > 0
  const provRingR = 54
  const provRingC = 2 * Math.PI * provRingR
  const provRingOffset = provRingC - ((summary.topProvince?.percent || 0) / 100) * provRingC

  function handleShareText() {
    const text = `Mi RUTEA Wrapped ${year} (${traveler.name}): ${summary.stats.places} destinos, ${summary.stats.provinces}/7 provincias, ${summary.stats.estimatedKm} km recorridos y arquetipo "${summary.archetype.title}". RUTEA · Tu ruta, tu experiencia.`
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    }).catch(() => {})
  }

  const cardVariant = slide === 0
    ? 'photo'
    : slide === 2
      ? 'teal'
      : 'cream'

  return createPortal(
    <div
      className={`rw-overlay rw-theme--${theme.id}`}
      role="dialog"
      aria-modal="true"
      aria-label={`RUTEA Wrapped ${year} de ${traveler.name}`}
      onClick={onClose}
    >
      <div className="rw-shell" onClick={(e) => e.stopPropagation()}>
        {/* Barra superior de progreso + controles */}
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
              RUTEA WRAPPED {year} · <strong>{firstName.toUpperCase()}</strong> · {slide + 1}/{CHAPTERS.length}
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

        {/* Visor principal cinematográfico con flechas laterales */}
        <div className="rw-viewer">
          <button
            type="button"
            className="rw-side-arrow"
            onClick={() => goTo(slide - 1)}
            disabled={slide === 0}
            aria-label="Capítulo anterior"
          >
            <ChevronLeft size={22} />
          </button>

          <article className={`rw-main-card rw-main-card--${cardVariant}`} style={{ '--rw-accent': theme.accent }}>
            {/* Fondo fotográfico inmersivo en la portada */}
            {slide === 0 && (
              <>
                <img className="rw-card-bg-photo" src={theme.bgImage} alt="" aria-hidden="true" />
                <div className="rw-card-bg-scrim" aria-hidden="true" />
              </>
            )}

            {/* Sticker troquelado temático del arquetipo del usuario */}
            <img
              className="rw-corner-sticker"
              src={theme.sticker}
              alt=""
              aria-hidden="true"
            />

            <div key={slide} className={`rw-slide-stage rw-enter--${direction}`}>
              {/* 01 · PORTADA PERSONALIZADA */}
              {slide === 0 && (
                <div className="rw-chapter rw-chapter--cover">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--lime">01 · PORTADA</span>
                    <span className="rw-ch-code rw-ch-code--light">#{passportCode}</span>
                  </div>

                  <div className="rw-cover-center">
                    <div className="rw-traveler-badge rw-lead">
                      {traveler.avatar ? (
                        <img src={traveler.avatar} alt="" className="rw-traveler-avatar" />
                      ) : (
                        <span className="rw-traveler-initials">{getInitials(traveler.name)}</span>
                      )}
                      <div>
                        <small>BITÁCORA PERSONAL</small>
                        <strong>{traveler.name}</strong>
                      </div>
                    </div>

                    <p className="rw-kicker rw-kicker--light rw-support">TU {year} EN COSTA RICA</p>
                    <h2 className="rw-cover-title rw-lead">RUTEA Wrapped</h2>
                    <p className="rw-serif-quote rw-serif-quote--light rw-support">
                      {hasVisits
                        ? `«${firstName}, este año dejaste tu huella en ${summary.stats.provinces} ${summary.stats.provinces === 1 ? 'provincia' : 'provincias'} de Costa Rica.»`
                        : `«Hola ${firstName}, tu pasaporte está listo para escribir tu primera gran ruta por Costa Rica.»`}
                    </p>
                  </div>

                  <div className="rw-cover-stats-bar rw-deco">
                    <div><strong>{summary.stats.places}</strong><span>Destinos</span></div>
                    <div><strong>{summary.stats.visits}</strong><span>Visitas</span></div>
                    <div><strong>{summary.stats.provinces}/7</strong><span>Provincias</span></div>
                  </div>
                </div>
              )}

              {/* 02 · RITMO Y KILÓMETROS CON COUNT-UP */}
              {slide === 1 && (
                <div className="rw-chapter rw-chapter--rhythm">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--sky">02 · RITMO</span>
                    <RouteIcon size={16} aria-hidden="true" />
                  </div>

                  <div className="rw-rhythm-head rw-lead">
                    <span className="rw-kicker">DISTANCIA DE {firstName.toUpperCase()}</span>
                    <div className="rw-big-metric">
                      <strong>{animatedKm}</strong>
                      <span>km</span>
                    </div>
                    <p className="rw-muted-copy">{summary.kmEquivalence}</p>
                  </div>

                  <div className="rw-bars-box rw-support" aria-label="Gráfica mensual de visitas">
                    {summary.monthlyCounts.map((count, idx) => {
                      const isPeak = idx === summary.peakMonthIndex && count > 0
                      const h = count > 0 ? Math.max(20, Math.round((count / maxMonthVal) * 100)) : 8
                      return (
                        <div key={`${MONTHS_SHORT[idx]}-${idx}`} className="rw-bar-item" title={`${MONTHS_SHORT[idx]}: ${count} visitas`}>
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

                  <div className="rw-peak-card rw-deco">
                    <Sparkles size={16} aria-hidden="true" />
                    <p>
                      {summary.peakMonthCount > 0 ? (
                        <>Tu mes más aventurero fue <strong>{summary.peakMonthLabel}</strong> con <strong>{summary.peakMonthCount} {summary.peakMonthCount === 1 ? 'visita' : 'visitas'}</strong>.</>
                      ) : (
                        <>Cada visita que registrés en <strong>Mi pasaporte</strong> encenderá tu gráfica mensual aquí.</>
                      )}
                    </p>
                  </div>
                </div>
              )}

              {/* 03 · TERRITORIO CON ANILLO RADIAL SVG */}
              {slide === 2 && (
                <div className="rw-chapter rw-chapter--territory">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--teal-soft">03 · TERRITORIO</span>
                    <MapPin size={16} aria-hidden="true" />
                  </div>

                  <div className="rw-terr-hero rw-lead">
                    <div className="rw-terr-ring-wrap">
                      <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden="true">
                        <circle cx="64" cy="64" r={provRingR} fill="none" stroke="rgba(250,246,238,0.16)" strokeWidth="9" />
                        <circle
                          cx="64"
                          cy="64"
                          r={provRingR}
                          fill="none"
                          stroke={theme.accent}
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeDasharray={provRingC}
                          strokeDashoffset={provRingOffset}
                          transform="rotate(-90 64 64)"
                          className="rw-terr-ring-arc"
                        />
                      </svg>
                      <div className="rw-terr-ring-center">
                        <strong>{summary.topProvince ? `${animatedProvPct}%` : `${summary.stats.provinces}/7`}</strong>
                        <span>{summary.topProvince ? 'del año' : 'país'}</span>
                      </div>
                    </div>

                    <span className="rw-kicker rw-kicker--light">
                      {summary.topProvince ? 'PROVINCIA PROTAGONISTA' : 'TU PRÓXIMO DESTINO'}
                    </span>
                    <h2>{summary.topProvince?.name || traveler.homeProvince || 'Costa Rica'}</h2>
                  </div>

                  <div className="rw-terr-bars rw-support">
                    {summary.topProvinces.length > 0 ? (
                      summary.topProvinces.slice(0, 4).map((prov, idx) => (
                        <div key={prov.name} className="rw-terr-row">
                          <span>{prov.name}</span>
                          <div className="rw-terr-track">
                            <i
                              className={idx === 0 ? 'is-lime' : ''}
                              style={{ width: `${Math.max(prov.percent, 14)}%` }}
                            />
                          </div>
                          <strong>{prov.count}</strong>
                        </div>
                      ))
                    ) : (
                      <p className="rw-terr-empty">
                        Aún no registrás visitas por provincia en {year}. Explorá el catálogo y sellá tu primera provincia.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 04 · ARQUETIPO PERSONALIZADO */}
              {slide === 3 && (
                <div className="rw-chapter rw-chapter--archetype">
                  <div className="rw-ch-meta rw-deco">
                    <span className="rw-ch-pill rw-ch-pill--mint">04 · ARQUETIPO</span>
                    <Award size={16} aria-hidden="true" />
                  </div>

                  <div className="rw-arch-seal-box rw-lead">
                    <div className="rw-arch-emblem">
                      <Trees size={28} aria-hidden="true" />
                    </div>
                    <span className="rw-kicker">SELLO OFICIAL DE {firstName.toUpperCase()}</span>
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

              {/* 05 · POSTAL Y SELLO DESTACADO */}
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
                        <img className="rw-placeholder-bg" src={theme.bgImage} alt="" aria-hidden="true" />
                        <div className="rw-placeholder-overlay">
                          <Camera size={24} aria-hidden="true" />
                          <strong>Tu primera postal espera aquí</strong>
                          <span>Subí una foto en Comunidad para enmarcarla en tu Wrapped.</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="rw-rare-stamp rw-support">
                    <span className="rw-rare-icon" aria-hidden="true"><Award size={18} /></span>
                    <div>
                      <small>Sello destacado de {firstName}</small>
                      <strong>{summary.featuredStamp?.title || 'Primer Sello por Desbloquear'}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* 06 · POSTAL RESUMEN FINAL PERSONALIZADA */}
              {slide === 5 && (
                <div className="rw-chapter rw-chapter--summary">
                  <div className="rw-summary-top rw-deco">
                    <div className="rw-summary-brand">
                      <img src={logo} alt="RUTEA" />
                      <div>
                        <span>RUTEA</span>
                        <small>{traveler.name}</small>
                      </div>
                    </div>
                    <span className="rw-year-badge">{year}</span>
                  </div>

                  <div className="rw-summary-mid rw-lead">
                    <div className="rw-summary-banner">
                      <Compass size={16} aria-hidden="true" />
                      <span>{summary.archetype.title}</span>
                    </div>

                    <span className="rw-kicker">
                      {summary.topPlaces.length > 0 ? 'TUS TOP DESTINOS' : 'TU BITÁCORA EN MARCHA'}
                    </span>

                    {summary.topPlaces.length > 0 ? (
                      <ol className="rw-top3-list">
                        {summary.topPlaces.slice(0, 3).map((place, idx) => (
                          <li key={`${place}-${idx}`}>
                            <span>0{idx + 1}</span> {place}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="rw-summary-empty">
                        {traveler.homeProvince
                          ? `Empezá explorando ${traveler.homeProvince} o cualquiera de las 7 provincias para llenar tu Top 3.`
                          : 'Registrá tus primeras visitas en Mi pasaporte para llenar tu Top 3 de destinos.'}
                      </p>
                    )}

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
                    <small>{passportCode}</small>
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
            <ChevronRight size={22} />
          </button>
        </div>

        {/* Botones de acción justo debajo de la tarjeta principal */}
        <div className="rw-primary-actions">
          <button
            type="button"
            className="rw-cta-cream"
            onClick={() => drawWrappedPng({ year, summary, traveler, passportCode, theme })}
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

        {/* Franja inferior interactiva de 6 capítulos */}
        <section className="rw-storyboard" aria-label={`Tu Historia Completa ${year}`}>
          <div className="rw-storyboard-head">
            <div>
              <h3>Historia de {firstName} · {year}</h3>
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
                      <strong>{firstName}</strong>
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
                      <strong>{summary.topProvince?.name || traveler.homeProvince || 'Costa Rica'}</strong>
                      <small>{summary.stats.provinces}/7 provincias</small>
                    </div>
                  )}
                  {ch.id === 3 && (
                    <div className="rw-thumb-body">
                      <strong>{summary.archetype.title}</strong>
                      <small>Tu arquetipo</small>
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
