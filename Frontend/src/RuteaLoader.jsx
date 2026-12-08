import { Compass, MapPin, Sparkles } from 'lucide-react'
import './RuteaLoader.css'

function JumpingStarScene() {
  return (
    <div className="rutea-star-stage" aria-hidden="true">
      {/* Destellos laterales */}
      <span className="rutea-star-sparkle is-left"><Sparkles size={16} /></span>
      <span className="rutea-star-sparkle is-right"><Sparkles size={14} /></span>

      {/* Estrella saltando y girando */}
      <div className="rutea-star-jumper">
        <svg className="rutea-star-svg" viewBox="0 0 96 96" width="76" height="76" fill="none">
          <defs>
            <linearGradient id="ruteaStarGrad" x1="16" y1="10" x2="80" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE066" />
              <stop offset="55%" stopColor="#F4B400" />
              <stop offset="100%" stopColor="#E07A2F" />
            </linearGradient>
          </defs>
          <path
            d="M48 9.5L58.7 31.2L82.6 34.7L65.3 51.6L69.4 75.4L48 64.1L26.6 75.4L30.7 51.6L13.4 34.7L37.3 31.2L48 9.5Z"
            fill="url(#ruteaStarGrad)"
            stroke="#C76A1A"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M48 20L54.4 33L68.7 35.1L58.4 45.2L60.8 59.4L48 52.7L35.2 59.4L37.6 45.2L27.3 35.1L41.6 33L48 20Z"
            fill="#FFF7CC"
            opacity="0.45"
          />
        </svg>
      </div>

      {/* Sombra sincronizada con el salto */}
      <span className="rutea-star-shadow" />
    </div>
  )
}

export default function RuteaLoader({
  title = 'Preparando tu bitácora…',
  subtitle = 'Sincronizando rutas, sellos y paisajes de Costa Rica',
  variant = 'page',
  cards = 3,
}) {
  if (variant === 'screen' || variant === 'pill') {
    return (
      <div className="rutea-screen-overlay" role="status" aria-live="polite" aria-label={title}>
        <div className="rutea-screen-card">
          <JumpingStarScene />
          <span className="rutea-loader-kicker">RUTEA · Bitácora de Costa Rica</span>
          <strong className="rutea-screen-title">{title}</strong>
          {subtitle && <p className="rutea-screen-sub">{subtitle}</p>}
          <div className="rutea-screen-bar" aria-hidden="true">
            <span />
          </div>
        </div>
      </div>
    )
  }

  if (variant === 'inline') {
    return (
      <div className="rutea-loader-inline" role="status" aria-live="polite">
        <span className="rutea-loader-seal rutea-loader-seal--sm" aria-hidden="true">
          <Compass size={16} />
        </span>
        <div className="rutea-loader-inline-copy">
          <strong>{title}</strong>
          {subtitle && <span>{subtitle}</span>}
        </div>
      </div>
    )
  }

  return (
    <section className="rutea-loader-card" role="status" aria-live="polite">
      <div className="rutea-loader-top">
        <div className="rutea-loader-seal" aria-hidden="true">
          <Compass size={24} strokeWidth={1.9} />
        </div>
        <div className="rutea-loader-copy">
          <span className="rutea-loader-kicker">Bitácora Viva · Costa Rica</span>
          <strong>{title}</strong>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="rutea-loader-trail" aria-hidden="true">
          <MapPin size={14} />
          <span className="rutea-trail-dot" />
          <span className="rutea-trail-dot" />
          <span className="rutea-trail-dot" />
        </div>
      </div>

      {cards > 0 && (
        <div className="rutea-loader-skeletons" aria-hidden="true">
          {Array.from({ length: cards }).map((_, idx) => (
            <div key={idx} className="rutea-skeleton-tile">
              <span className="rutea-skeleton-line is-short" />
              <span className="rutea-skeleton-line is-title" />
              <span className="rutea-skeleton-line is-body" />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
