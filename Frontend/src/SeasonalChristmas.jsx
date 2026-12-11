import { useState } from 'react'
import './SeasonalChristmas.css'

// Decoración navideña (1 al 19 de diciembre), basada en el diseño de Stitch.
// Todo es visual: los elementos no capturan clics.

const FLAKE_COUNT = 18

const FLAKE_SIZES = {
  lg: [22, 28],
  md: [16, 22],
  sm: [12, 16],
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}

// Valores aleatorios generados una sola vez por carga de página.
function buildFlakes() {
  const kinds = ['lg', 'md', 'sm']
  return Array.from({ length: FLAKE_COUNT }, (_, i) => {
    const sym = kinds[i % kinds.length]
    const [minSize, maxSize] = FLAKE_SIZES[sym]
    return {
      id: i,
      sym,
      left: randomBetween(0, 100),
      size: randomBetween(minSize, maxSize),
      fall: randomBetween(12, 22),
      delay: -randomBetween(0, 20),
      sway: randomBetween(12, 26),
      swayDur: randomBetween(4.8, 7.8),
      spin: randomBetween(5, 13),
      dir: Math.random() < 0.5 ? 'normal' : 'reverse',
      opacity: randomBetween(0.82, 0.97),
      staticTop: randomBetween(10, 90),
    }
  })
}

// Símbolos de copo reutilizables (contorno azul + relleno blanco).
function FlakeSymbols() {
  return (
    <>
      <symbol id="rutea-flake-lg" viewBox="0 0 32 32">
        <g stroke="#19566B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M16 2.5V29.5M4.3 9.25L27.7 22.75M27.7 9.25L4.3 22.75" />
          <path d="M13 5.8L16 8.5L19 5.8M13 26.2L16 23.5L19 26.2" />
          <path d="M6.4 13.7L9.8 12.4L8.6 8.8M25.6 18.3L22.2 19.6L23.4 23.2" />
          <path d="M23.4 8.8L22.2 12.4L25.6 13.7M8.6 23.2L9.8 19.6L6.4 18.3" />
          <polygon points="16,12 19.5,14 19.5,18 16,20 12.5,18 12.5,14" />
        </g>
        <g stroke="#FFFFFF" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M16 2.5V29.5M4.3 9.25L27.7 22.75M27.7 9.25L4.3 22.75" />
          <path d="M13 5.8L16 8.5L19 5.8M13 26.2L16 23.5L19 26.2" />
          <path d="M6.4 13.7L9.8 12.4L8.6 8.8M25.6 18.3L22.2 19.6L23.4 23.2" />
          <path d="M23.4 8.8L22.2 12.4L25.6 13.7M8.6 23.2L9.8 19.6L6.4 18.3" />
          <polygon points="16,12 19.5,14 19.5,18 16,20 12.5,18 12.5,14" fill="#FFFFFF" fillOpacity="0.35" />
        </g>
      </symbol>

      <symbol id="rutea-flake-md" viewBox="0 0 24 24">
        <g stroke="#19566B" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17" />
          <path d="M9.8 4.8L12 6.8L14.2 4.8M9.8 19.2L12 17.2L14.2 19.2" />
          <path d="M4.8 10.2L7.5 9.4L6.8 6.7M19.2 13.8L16.5 14.6L17.2 17.3" />
          <path d="M17.2 6.7L16.5 9.4L19.2 10.2M6.8 17.3L7.5 14.6L4.8 13.8" />
          <circle cx="12" cy="12" r="2.2" />
        </g>
        <g stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17" />
          <path d="M9.8 4.8L12 6.8L14.2 4.8M9.8 19.2L12 17.2L14.2 19.2" />
          <path d="M4.8 10.2L7.5 9.4L6.8 6.7M19.2 13.8L16.5 14.6L17.2 17.3" />
          <path d="M17.2 6.7L16.5 9.4L19.2 10.2M6.8 17.3L7.5 14.6L4.8 13.8" />
          <circle cx="12" cy="12" r="2.2" fill="#FFFFFF" />
        </g>
      </symbol>

      <symbol id="rutea-flake-sm" viewBox="0 0 18 18">
        <g stroke="#19566B" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M9 1.8V16.2M2.76 5.4L15.24 12.6M15.24 5.4L2.76 12.6" />
          <path d="M7.4 4.2L9 5.5L10.6 4.2M7.4 13.8L9 12.5L10.6 13.8" />
          <path d="M4.2 7.8L6 7.2L5.5 5.4M13.8 10.2L12 10.8L12.5 12.6" />
          <path d="M12.5 5.4L12 7.2L13.8 7.8M5.5 12.6L6 10.8L4.2 10.2" />
        </g>
        <g stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M9 1.8V16.2M2.76 5.4L15.24 12.6M15.24 5.4L2.76 12.6" />
          <path d="M7.4 4.2L9 5.5L10.6 4.2M7.4 13.8L9 12.5L10.6 13.8" />
          <path d="M4.2 7.8L6 7.2L5.5 5.4M13.8 10.2L12 10.8L12.5 12.6" />
          <path d="M12.5 5.4L12 7.2L13.8 7.8M5.5 12.6L6 10.8L4.2 10.2" />
        </g>
      </symbol>
    </>
  )
}

// Gradientes de brillo de los focos (se referencian desde la guirnalda y las ramas).
function GlowDefs() {
  return (
    <>
      <radialGradient id="glow-red" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FF6B6B" stopOpacity="0.75" />
        <stop offset="100%" stopColor="#D9383A" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="glow-gold" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FFE57F" stopOpacity="0.85" />
        <stop offset="100%" stopColor="#F5C542" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="glow-green" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#69E097" stopOpacity="0.75" />
        <stop offset="100%" stopColor="#2EA05E" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="glow-warm" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FFFBE6" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#F5C542" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="glow-blue" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#7AD9F5" stopOpacity="0.75" />
        <stop offset="100%" stopColor="#2A7992" stopOpacity="0" />
      </radialGradient>
    </>
  )
}

// Un foco de la guirnalda: halo + bombilla.
function Bulb({ x, y, className, glow, fill, stroke, highlight, highlightOpacity, r = 9 }) {
  return (
    <g className={className} transform={`translate(${x}, ${y})`}>
      <circle cx="0" cy="2" r={r} fill={`url(#${glow})`} />
      <rect x="-1.6" y="-6.5" width="3.2" height="3" rx="0.6" fill="#215236" />
      <path
        d="M0 -3.5 C2.6 -3.5, 3.2 -0.5, 2.8 2.2 C2.4 4.4, 1.2 5.4, 0 5.4 C-1.2 5.4, -2.4 4.4, -2.8 2.2 C-3.2 -0.5, -2.6 -3.5, 0 -3.5 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="0.55"
      />
      <ellipse cx="-0.9" cy="0.5" rx="0.8" ry="1.8" fill={highlight} opacity={highlightOpacity} />
    </g>
  )
}

function Garland() {
  return (
    <svg className="rutea-garland" width="100%" height="24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <pattern id="rutea-garland-pattern" width="300" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 3.5 Q75 10 150 3.5 T300 3.5" fill="none" stroke="#215236" strokeWidth="1.6" strokeLinecap="round" />

          <g fill="#2F6E49" stroke="#215236" strokeWidth="0.55">
            <path d="M16 4 C11 8, 10 12, 14 14 C18 11, 19 7, 16 4 Z" />
            <path d="M22 4 C26 9, 30 10, 32 7 C29 4, 25 3, 22 4 Z" fill="#215236" />
            <path d="M48 6 C43 10, 43 14, 47 15 C51 12, 51 8, 48 6 Z" />
            <path d="M78 7 C73 10, 72 14, 75 16 C80 14, 81 10, 78 7 Z" fill="#215236" />
            <path d="M86 6 C90 10, 95 11, 97 8 C94 5, 90 5, 86 6 Z" />
            <path d="M118 4 C114 8, 114 12, 118 14 C122 11, 122 7, 118 4 Z" fill="#215236" />
            <path d="M148 3.5 C144 8, 145 12, 149 13 C153 10, 152 6, 148 3.5 Z" />
            <path d="M178 4 C174 8, 173 12, 176 14 C181 12, 182 8, 178 4 Z" fill="#215236" />
            <path d="M208 4 C204 8, 205 12, 209 13 C212 10, 212 6, 208 4 Z" />
            <path d="M238 4 C234 8, 233 12, 237 14 C241 12, 242 8, 238 4 Z" fill="#215236" />
            <path d="M270 4 C266 8, 267 12, 271 13 C274 10, 274 6, 270 4 Z" />
          </g>

          <circle cx="98" cy="10" r="1.8" fill="#C83232" />
          <circle cx="101.5" cy="11.5" r="1.6" fill="#D9383A" />
          <circle cx="246" cy="9.5" r="1.8" fill="#C83232" />
          <circle cx="249.5" cy="11" r="1.6" fill="#D9383A" />

          <Bulb x={34} y={12} className="rutea-bulb-a" glow="glow-red" fill="#E03B3B" stroke="#173F4A" highlight="#FFD6D6" highlightOpacity={0.75} />
          <Bulb x={86} y={13} className="rutea-bulb-b" glow="glow-gold" fill="#F5C542" stroke="#946B49" highlight="#FFFBE6" highlightOpacity={0.85} r={9.5} />
          <Bulb x={136} y={11.5} className="rutea-bulb-c" glow="glow-green" fill="#2EA05E" stroke="#173F4A" highlight="#D2FFE3" highlightOpacity={0.75} />
          <Bulb x={188} y={12} className="rutea-bulb-a" glow="glow-warm" fill="#FFF6D6" stroke="#19566B" highlight="#FFFFFF" highlightOpacity={0.9} r={9.5} />
          <Bulb x={232} y={12.5} className="rutea-bulb-b" glow="glow-red" fill="#E03B3B" stroke="#173F4A" highlight="#FFD6D6" highlightOpacity={0.75} />
          <Bulb x={278} y={11.5} className="rutea-bulb-c" glow="glow-blue" fill="#3298B8" stroke="#173F4A" highlight="#D9F6FF" highlightOpacity={0.8} />
        </pattern>
      </defs>
      <rect width="100%" height="24" fill="url(#rutea-garland-pattern)" />
    </svg>
  )
}

// Rama de pino en una esquina. `mirror` la refleja para la esquina derecha.
function Sprig({ mirror }) {
  return (
    <svg
      className={`rutea-corner-sprig ${mirror ? 'rutea-corner-sprig--right' : 'rutea-corner-sprig--left'}`}
      viewBox="0 0 160 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <g transform={mirror ? 'translate(160, 0) scale(-1, 1)' : undefined}>
        <g stroke="#215236" strokeWidth="2" strokeLinecap="round">
          <path d="M-4 122 Q32 94 74 72" />
          <path d="M-4 122 Q24 72 48 34" />
          <path d="M-4 122 Q54 108 112 104" />
        </g>
        <g fill="#2F6E49" stroke="#173F4A" strokeWidth="0.7">
          <path d="M18 96 C6 76, 12 58, 28 50 C34 68, 30 84, 18 96 Z" />
          <path d="M26 88 C36 66, 54 56, 70 58 C64 76, 48 88, 26 88 Z" fill="#215236" />
          <path d="M40 104 C58 84, 80 80, 98 90 C84 106, 62 112, 40 104 Z" />
          <path d="M8 76 C2 54, 14 34, 30 26 C32 46, 24 64, 8 76 Z" fill="#215236" />
          <path d="M62 114 C82 100, 108 100, 126 112 C108 122, 82 122, 62 114 Z" />
        </g>
        <g transform="translate(28, 92) rotate(-25)">
          <ellipse cx="0" cy="0" rx="9" ry="12.5" fill="#946B49" stroke="#173F4A" strokeWidth="0.9" />
          <path d="M-6 -4 Q0 -1 6 -4 M-7 1 Q0 4 7 1 M-5 6 Q0 8.5 5 6" stroke="#5C4028" strokeWidth="1.1" fill="none" strokeLinecap="round" />
        </g>
        <g>
          <circle cx="46" cy="82" r="5" fill="#C83232" stroke="#173F4A" strokeWidth="0.7" />
          <circle cx="44.3" cy="80.3" r="1.4" fill="#FFFFFF" fillOpacity="0.78" />
          <circle cx="56" cy="87" r="4.4" fill="#D9383A" stroke="#173F4A" strokeWidth="0.7" />
          <circle cx="54.5" cy="85.5" r="1.2" fill="#FFFFFF" fillOpacity="0.78" />
          <circle cx="48" cy="94" r="4.6" fill="#C83232" stroke="#173F4A" strokeWidth="0.7" />
          <circle cx="46.4" cy="92.4" r="1.3" fill="#FFFFFF" fillOpacity="0.78" />
        </g>
        {mirror ? (
          <>
            <g className="rutea-bulb-a">
              <circle cx="34" cy="54" r="7" fill="url(#glow-red)" />
              <circle cx="34" cy="54" r="2.6" fill="#E03B3B" stroke="#173F4A" strokeWidth="0.5" />
            </g>
            <g className="rutea-bulb-c">
              <circle cx="82" cy="94" r="7" fill="url(#glow-gold)" />
              <circle cx="82" cy="94" r="2.5" fill="#F5C542" stroke="#946B49" strokeWidth="0.5" />
            </g>
            <g className="rutea-bulb-b">
              <circle cx="112" cy="108" r="6.5" fill="url(#glow-green)" />
              <circle cx="112" cy="108" r="2.4" fill="#2EA05E" stroke="#173F4A" strokeWidth="0.5" />
            </g>
          </>
        ) : (
          <>
            <g className="rutea-bulb-b">
              <circle cx="34" cy="54" r="7" fill="url(#glow-gold)" />
              <circle cx="34" cy="54" r="2.6" fill="#F5C542" stroke="#946B49" strokeWidth="0.5" />
            </g>
            <g className="rutea-bulb-a">
              <circle cx="82" cy="94" r="7" fill="url(#glow-red)" />
              <circle cx="82" cy="94" r="2.5" fill="#E03B3B" stroke="#173F4A" strokeWidth="0.5" />
            </g>
            <g className="rutea-bulb-c">
              <circle cx="112" cy="108" r="6.5" fill="url(#glow-warm)" />
              <circle cx="112" cy="108" r="2.4" fill="#FFF6D6" stroke="#19566B" strokeWidth="0.5" />
            </g>
          </>
        )}
      </g>
    </svg>
  )
}

export default function SeasonalChristmas() {
  const [flakes] = useState(buildFlakes)
  return (
    <>
      <svg width="0" height="0" style={{ position: 'absolute', overflow: 'hidden' }} aria-hidden="true">
        <defs>
          <FlakeSymbols />
          <GlowDefs />
        </defs>
      </svg>

      <Garland />

      <div className="rutea-snow-layer" aria-hidden="true">
        {flakes.map((f) => (
          <div
            key={f.id}
            className="rutea-flake"
            style={{
              left: `${f.left}%`,
              '--fall-dur': `${f.fall}s`,
              '--fall-delay': `${f.delay}s`,
              '--flake-opacity': f.opacity,
              '--static-top': `${f.staticTop}vh`,
            }}
          >
            <span
              className="rutea-flake-sway"
              style={{
                '--sway-amp': `${f.sway}px`,
                '--sway-dur': `${f.swayDur}s`,
                '--sway-delay': `${f.delay * 0.5}s`,
              }}
            >
              <span
                className="rutea-flake-spin"
                style={{
                  width: `${f.size}px`,
                  height: `${f.size}px`,
                  '--spin-dur': `${f.spin}s`,
                  '--spin-delay': `${f.delay * 0.3}s`,
                  '--spin-dir': f.dir,
                }}
              >
                <svg width="100%" height="100%" viewBox="0 0 32 32" aria-hidden="true">
                  <use href={`#rutea-flake-${f.sym}`} />
                </svg>
              </span>
            </span>
          </div>
        ))}
      </div>

      <Sprig />
      <Sprig mirror />
    </>
  )
}
