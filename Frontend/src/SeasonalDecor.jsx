import { useState } from 'react'
import { getActiveSeason } from './utils/seasonal'
import { useSettings } from './utils/settings'
import SeasonalChristmas from './SeasonalChristmas'
import './SeasonalDecor.css'

const CONFETTI_COUNT = 36
const CONFETTI_COLORS = ['#F5C542', '#8CC47D', '#2A7992', '#B8603C', '#FFFFFF', '#90CFE4']

// Valores aleatorios generados una sola vez por carga de página.
function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}

function buildConfetti() {
  return Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
    id: i,
    left: randomBetween(0, 100),
    width: randomBetween(6, 10),
    height: randomBetween(10, 16),
    duration: randomBetween(7, 14),
    delay: -randomBetween(0, 14),
    drift: randomBetween(-60, 60),
    spin: randomBetween(360, 900),
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  }))
}

function NewYearDecor() {
  const [pieces] = useState(buildConfetti)
  return (
    <>
      <div className="seasonal-newyear-badge" aria-hidden="true">
        ¡Feliz Año Nuevo!
      </div>
      <div className="seasonal-confetti" aria-hidden="true">
        {pieces.map((p) => (
          <span
            key={p.id}
            className="seasonal-confetti-piece"
            style={{
              left: `${p.left}%`,
              width: `${p.width}px`,
              height: `${p.height}px`,
              background: p.color,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
              '--drift': `${p.drift}px`,
              '--spin': `${p.spin}deg`,
            }}
          />
        ))}
      </div>
    </>
  )
}

export default function SeasonalDecor() {
  const [season] = useState(() => getActiveSeason())
  const { settings } = useSettings()
  if (!season || !settings.seasonalDecor) return null
  return (
    <div className={`seasonal-decor seasonal-decor--${season}`} aria-hidden="true">
      {season === 'christmas' ? <SeasonalChristmas /> : <NewYearDecor />}
    </div>
  )
}
