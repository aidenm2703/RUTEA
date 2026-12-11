import { useState } from 'react'
import { getActiveSeason } from './utils/seasonal'
import './SeasonalDecor.css'

const SNOW_COUNT = 42
const CONFETTI_COUNT = 36
const CONFETTI_COLORS = ['#F5C542', '#8CC47D', '#2A7992', '#B8603C', '#FFFFFF', '#90CFE4']

// Valores aleatorios generados una sola vez por carga de página.
function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}

function buildSnowflakes() {
  return Array.from({ length: SNOW_COUNT }, (_, i) => ({
    id: i,
    left: randomBetween(0, 100),
    size: randomBetween(8, 18),
    duration: randomBetween(10, 22),
    delay: -randomBetween(0, 20),
    drift: randomBetween(-40, 40),
    opacity: randomBetween(0.5, 0.95),
  }))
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

function ChristmasDecor() {
  const [flakes] = useState(buildSnowflakes)
  return (
    <>
      <div className="seasonal-garland" aria-hidden="true" />
      <div className="seasonal-ornament seasonal-ornament--left" aria-hidden="true">
        <svg viewBox="0 0 40 52" width="44" height="58">
          <line x1="20" y1="0" x2="20" y2="10" stroke="#946B49" strokeWidth="2" />
          <rect x="16" y="7" width="8" height="5" rx="1" fill="#D5C8B8" />
          <circle cx="20" cy="32" r="18" fill="#B8603C" />
          <circle cx="14" cy="26" r="4" fill="#F4D9A6" opacity="0.7" />
        </svg>
      </div>
      <div className="seasonal-ornament seasonal-ornament--right" aria-hidden="true">
        <svg viewBox="0 0 40 52" width="44" height="58">
          <line x1="20" y1="0" x2="20" y2="10" stroke="#946B49" strokeWidth="2" />
          <rect x="16" y="7" width="8" height="5" rx="1" fill="#D5C8B8" />
          <circle cx="20" cy="32" r="18" fill="#2F6E49" />
          <circle cx="14" cy="26" r="4" fill="#CFE9D6" opacity="0.7" />
        </svg>
      </div>
      <div className="seasonal-snow" aria-hidden="true">
        {flakes.map((f) => (
          <span
            key={f.id}
            className="seasonal-snowflake"
            style={{
              left: `${f.left}%`,
              fontSize: `${f.size}px`,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              opacity: f.opacity,
              '--drift': `${f.drift}px`,
            }}
          >
            ❄
          </span>
        ))}
      </div>
    </>
  )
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
  if (!season) return null
  return (
    <div className={`seasonal-decor seasonal-decor--${season}`} aria-hidden="true">
      {season === 'christmas' ? <ChristmasDecor /> : <NewYearDecor />}
    </div>
  )
}
