import { Compass, Leaf, MapPin } from 'lucide-react'
import './RuteaLoader.css'

function WalkingExplorerScene() {
  return (
    <div className="rutea-walk-stage" aria-hidden="true">
      {/* Hojas tropicales flotando */}
      <span className="rutea-float-leaf is-left"><Leaf size={20} /></span>
      <span className="rutea-float-leaf is-right"><Leaf size={17} /></span>

      {/* Muñequito explorador caminando */}
      <svg className="rutea-walker-svg" viewBox="0 0 96 96" width="96" height="96" fill="none">
        {/* Sombra en el suelo */}
        <ellipse className="rutea-walker-shadow" cx="48" cy="84" rx="18" ry="4" fill="currentColor" opacity="0.16" />

        <g className="rutea-walker-body">
          {/* Mochila */}
          <rect x="29" y="38" width="12" height="20" rx="5" fill="#C85A32" />
          {/* Pierna trasera */}
          <line className="rutea-leg-back" x1="46" y1="58" x2="39" y2="78" stroke="#173F4A" strokeWidth="5.5" strokeLinecap="round" />
          {/* Pierna delantera */}
          <line className="rutea-leg-front" x1="50" y1="58" x2="57" y2="78" stroke="#204e2b" strokeWidth="5.5" strokeLinecap="round" />
          {/* Torso */}
          <rect x="39" y="35" width="18" height="25" rx="7" fill="#386641" />
          {/* Brazo */}
          <line className="rutea-arm" x1="49" y1="41" x2="62" y2="52" stroke="#E09F3E" strokeWidth="4.5" strokeLinecap="round" />
          {/* Cabeza */}
          <circle cx="49" cy="24" r="9.5" fill="#F3C6A5" />
          {/* Sombrero de explorador */}
          <path d="M36 20 Q49 11 62 20 Z" fill="#B08968" />
          <line x1="33" y1="20.5" x2="65" y2="20.5" stroke="#8A6546" strokeWidth="3" strokeLinecap="round" />
          {/* Hoja pequeña en el sombrero */}
          <path d="M56 15 C59 10, 64 11, 63 16 C60 17, 57 17, 56 15 Z" fill="#5B9667" />
        </g>
      </svg>

      {/* Sendero punteado animado */}
      <div className="rutea-walk-path">
        <span />
      </div>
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
          <WalkingExplorerScene />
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
