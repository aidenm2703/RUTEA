import { Compass, MapPin } from 'lucide-react'
import './RuteaLoader.css'

export default function RuteaLoader({
  title = 'Preparando tu bitácora…',
  subtitle = 'Sincronizando rutas, sellos y paisajes de Costa Rica',
  variant = 'page',
  cards = 3,
}) {
  if (variant === 'pill') {
    return (
      <div className="rutea-loader-pill" role="status" aria-live="polite">
        <span className="rutea-loader-seal rutea-loader-seal--sm" aria-hidden="true">
          <Compass size={15} />
        </span>
        <span>{title}</span>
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
