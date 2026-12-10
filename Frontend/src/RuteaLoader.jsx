import { Compass, MapPin } from 'lucide-react'
import './RuteaLoader.css'

function FallingLeafScene() {
  return (
    <div className="rutea-leaf-stage" aria-hidden="true">
      {/* Brisa suave y destellos naturales */}
      <span className="rutea-breeze-dot is-a" />
      <span className="rutea-breeze-dot is-b" />
      <span className="rutea-breeze-dot is-c" />

      {/* Hojita tropical cayendo con vaivén natural */}
      <div className="rutea-leaf-faller">
        <svg className="rutea-leaf-svg" viewBox="0 0 96 96" width="66" height="66" fill="none">
          <defs>
            <linearGradient id="ruteaLeafGrad" x1="18" y1="14" x2="78" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9EE37D" />
              <stop offset="52%" stopColor="#469156" />
              <stop offset="100%" stopColor="#1F5634" />
            </linearGradient>
          </defs>
          {/* Silueta de hoja tropical */}
          <path
            d="M78 16C48 16 24 34 20 66C19 72 22 76 28 75C58 72 78 48 78 16Z"
            fill="url(#ruteaLeafGrad)"
            stroke="#1B472B"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Tallo y nervadura central */}
          <path
            d="M14 82C26 70 48 48 72 22"
            stroke="#E7F9DC"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Nervaduras laterales */}
          <path d="M36 59C35 50 38 43 44 37" stroke="#D4F2C4" strokeWidth="1.9" strokeLinecap="round" opacity="0.85" />
          <path d="M51 44C50 36 53 30 59 25" stroke="#D4F2C4" strokeWidth="1.9" strokeLinecap="round" opacity="0.85" />
          <path d="M39 58C48 59 55 56 61 50" stroke="#D4F2C4" strokeWidth="1.9" strokeLinecap="round" opacity="0.85" />
          <path d="M53 43C61 44 67 41 71 36" stroke="#D4F2C4" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
        </svg>
      </div>

      {/* Sombra sutil en el suelo */}
      <span className="rutea-leaf-shadow" />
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
          <FallingLeafScene />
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
