import { Award, Compass, Map, MapPin, Route } from 'lucide-react'
import './AchievementBadge.css'

const designs = {
  'primer-sello': { Icon: MapPin, tone: 'coral', mark: '01', title: 'Primera huella' },
  'cinco-cantones': { Icon: Route, tone: 'teal', mark: '05', title: 'Ruta de cantones' },
  'tres-provincias': { Icon: Compass, tone: 'gold', mark: '03', title: 'Explorador regional' },
  'siete-provincias': { Icon: Map, tone: 'forest', mark: '07', title: 'Costa Rica completa' },
}

export default function AchievementBadge({ badge, highlighted = false }) {
  const design = designs[badge.slug] ?? { Icon: Award, tone: 'teal', mark: String(badge.threshold ?? '★'), title: badge.name }
  const { Icon } = design
  return <article className={`achievement-badge achievement-badge--${design.tone} ${highlighted ? 'is-highlighted' : ''}`}>
    <div className="achievement-badge-art" aria-label={`Insignia conseguida: ${badge.name}`} role="img">
      <span className="achievement-badge-ribbon achievement-badge-ribbon--left" />
      <span className="achievement-badge-ribbon achievement-badge-ribbon--right" />
      <div className="achievement-badge-medal">
        <span className="achievement-badge-number">{design.mark}</span>
        <Icon size={27} strokeWidth={1.8} aria-hidden="true" />
        <span className="achievement-badge-stars">✦ · ✦</span>
      </div>
    </div>
    <div className="achievement-badge-copy">
      <strong>{badge.name}</strong>
      <span>{design.title} · {badge.threshold} {badge.metric === 'provinces' ? 'provincias' : badge.metric === 'cantons' ? 'cantones' : 'visita'}</span>
    </div>
  </article>
}
