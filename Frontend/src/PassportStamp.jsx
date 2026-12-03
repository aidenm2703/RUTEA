import { useId } from 'react'

const TONE_COLORS = {
  forest: { ink: '#386641', soft: 'rgba(56, 102, 65, 0.10)', accent: '#6A994E' },
  moss: { ink: '#4F7A35', soft: 'rgba(106, 153, 78, 0.13)', accent: '#A7C957' },
  lagoon: { ink: '#2F6F7E', soft: 'rgba(47, 111, 126, 0.11)', accent: '#8FB8BD' },
  terracotta: { ink: '#B85C38', soft: 'rgba(184, 92, 56, 0.11)', accent: '#D47B56' },
  earth: { ink: '#8C6239', soft: 'rgba(176, 137, 104, 0.14)', accent: '#B08968' },
  night: { ink: '#173F4A', soft: 'rgba(23, 63, 74, 0.11)', accent: '#2F6F7E' },
}

function buildScallopPath(cx, cy, outerR, innerR, teeth = 28) {
  const pts = []
  const total = teeth * 2
  for (let i = 0; i < total; i++) {
    const angle = (i * Math.PI * 2) / total - Math.PI / 2
    const r = i % 2 === 0 ? outerR : innerR
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`)
  }
  return `M ${pts[0]} L ${pts.slice(1).join(' L ')} Z`
}

function splitLines(text = '', maxLen = 15) {
  const words = String(text).trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ['RUTEA']
  const lines = ['']
  for (const w of words) {
    const candidate = lines.at(-1) ? `${lines.at(-1)} ${w}` : w
    if (candidate.length > maxLen && lines.at(-1)) lines.push(w)
    else lines[lines.length - 1] = candidate
  }
  return lines.slice(0, 2)
}

function shortAction(text = '', maxLen = 28) {
  const clean = String(text).trim()
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean
}

export default function PassportStamp({
  shape = 'circle',
  tone = 'forest',
  topLabel = 'COSTA RICA · RUTEA',
  title = 'PRIMER DESTINO',
  actionText = 'Visitó Costa Rica',
  bottomLabel = 'VERIFICADO',
  earned = true,
  tilt = 0,
  svgRef,
}) {
  const uid = useId().replace(/:/g, '')
  const palette = TONE_COLORS[tone] ?? TONE_COLORS.forest
  const ink = earned ? palette.ink : '#7A766C'
  const lines = splitLines(title, shape === 'triangle' ? 12 : 15)
  const subAction = shortAction(actionText, shape === 'triangle' ? 20 : 28)

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 220 220"
      className={`rutea-stamp-svg ${earned ? 'is-earned' : 'is-locked'}`}
      style={{ '--stamp-tilt': `${tilt}deg` }}
      role="img"
      aria-label={`Sello ${title}: ${actionText}`}
    >
      <defs>
        {/* Subtle vintage rubber-ink grain texture */}
        <filter id={`ink-${uid}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <path id={`topArc-${uid}`} d="M 32,110 A 78,78 0 0,1 188,110" />
        <path id={`botArc-${uid}`} d="M 186,114 A 76,76 0 0,1 34,114" />
      </defs>

      <g filter={`url(#ink-${uid})`}>
        {/* 1. CIRCULAR DOUBLE-RING PASSPORT STAMP (Ref 1: Berlin / Buenos Aires / Barcelona) */}
        {shape === 'circle' && (
          <>
            <circle cx="110" cy="110" r="98" fill={earned ? palette.soft : 'transparent'} stroke={ink} strokeWidth="4" strokeDasharray="46 3 24 2 62 3" />
            <circle cx="110" cy="110" r="90" fill="none" stroke={ink} strokeWidth="1.4" />
            <circle cx="110" cy="110" r="64" fill="none" stroke={ink} strokeWidth="1.5" strokeDasharray="3 3" />

            <text fill={ink} fontSize="10.5" fontWeight="800" letterSpacing="2.2" fontFamily="Epilogue, sans-serif">
              <textPath href={`#topArc-${uid}`} startOffset="50%" textAnchor="middle">
                ★ {topLabel.slice(0, 20)} ★
              </textPath>
            </text>

            <text fill={ink} fontSize="9.5" fontWeight="700" letterSpacing="1.8" fontFamily="ui-monospace, monospace">
              <textPath href={`#botArc-${uid}`} startOffset="50%" textAnchor="middle">
                {bottomLabel.slice(0, 22)}
              </textPath>
            </text>

            {/* Center ribbon box */}
            <rect x="18" y="76" width="184" height="68" rx="6" fill="#FFF9F0" fillOpacity="0.92" stroke={ink} strokeWidth="2.4" />
            <line x1="26" y1="82" x2="194" y2="82" stroke={ink} strokeWidth="0.9" strokeDasharray="3 2" />
            <line x1="26" y1="138" x2="194" y2="138" stroke={ink} strokeWidth="0.9" strokeDasharray="3 2" />

            {lines.map((line, idx) => (
              <text
                key={line + idx}
                x="110"
                y={lines.length === 1 ? 108 : 100 + idx * 16}
                textAnchor="middle"
                fill={ink}
                fontSize={lines.length === 1 ? '14.5' : '12.5'}
                fontWeight="900"
                letterSpacing="0.9"
                fontFamily="Epilogue, sans-serif"
              >
                {line}
              </text>
            ))}
            <text x="110" y="131" textAnchor="middle" fill={ink} fontSize="8.6" fontWeight="700" fontFamily="Inter, sans-serif">
              {subAction}
            </text>
          </>
        )}

        {/* 2. SCALLOPED ECO-BOTANICAL SEAL (Ref 2: Carbon Neutral green scalloped seals) */}
        {shape === 'scalloped' && (
          <>
            <path d={buildScallopPath(110, 110, 102, 92, 26)} fill={ink} fillOpacity={earned ? '0.94' : '0.32'} />
            <circle cx="110" cy="110" r="82" fill="#FFF9F0" fillOpacity="0.94" stroke={ink} strokeWidth="2" />
            <circle cx="110" cy="110" r="75" fill="none" stroke={ink} strokeWidth="1.2" strokeDasharray="4 3" />

            {/* Botanical leaf mark at top */}
            <path d="M110 46 C100 52, 98 63, 110 70 C122 63, 120 52, 110 46 Z" fill={ink} />
            <line x1="110" y1="50" x2="110" y2="71" stroke="#FFF9F0" strokeWidth="1.4" />

            <text x="110" y="84" textAnchor="middle" fill={ink} fontSize="8.6" fontWeight="800" letterSpacing="1.8" fontFamily="Epilogue, sans-serif">
              {topLabel.slice(0, 20)}
            </text>

            {/* Diagonal eco-banner across center */}
            <g transform="rotate(-6 110 112)">
              <rect x="30" y="92" width="160" height="40" rx="5" fill={ink} />
              {lines.map((line, idx) => (
                <text
                  key={line + idx}
                  x="110"
                  y={lines.length === 1 ? 117 : 109 + idx * 14}
                  textAnchor="middle"
                  fill="#FFF9F0"
                  fontSize={lines.length === 1 ? '13.5' : '11.5'}
                  fontWeight="900"
                  letterSpacing="0.8"
                  fontFamily="Epilogue, sans-serif"
                >
                  {line}
                </text>
              ))}
            </g>

            <text x="110" y="150" textAnchor="middle" fill={ink} fontSize="8.3" fontWeight="700" fontFamily="Inter, sans-serif">
              {subAction}
            </text>
            <text x="110" y="166" textAnchor="middle" fill={ink} fontSize="8.4" fontWeight="800" letterSpacing="1.2" fontFamily="ui-monospace, monospace">
              ★ {bottomLabel.slice(0, 18)} ★
            </text>
          </>
        )}

        {/* 3. PERFORATED POSTAGE STAMP (Ref 1: Bangkok / Buenos Aires Approved) */}
        {shape === 'postage' && (
          <>
            <rect x="18" y="28" width="184" height="164" rx="4" fill={earned ? palette.soft : 'transparent'} stroke={ink} strokeWidth="5.5" strokeDasharray="3 6.5" strokeLinecap="round" />
            <rect x="28" y="38" width="164" height="144" rx="2" fill="#FFF9F0" fillOpacity="0.9" stroke={ink} strokeWidth="2.2" />
            <rect x="34" y="44" width="152" height="132" rx="1" fill="none" stroke={ink} strokeWidth="1" strokeDasharray="2 3" />

            <text x="110" y="64" textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="800" letterSpacing="2" fontFamily="Epilogue, sans-serif">
              {topLabel.slice(0, 20)}
            </text>
            <text x="110" y="79" textAnchor="middle" fill={ink} fontSize="11">★ ★ ★</text>

            <line x1="42" y1="88" x2="178" y2="88" stroke={ink} strokeWidth="1.6" />
            {lines.map((line, idx) => (
              <text
                key={line + idx}
                x="110"
                y={lines.length === 1 ? 114 : 107 + idx * 16}
                textAnchor="middle"
                fill={ink}
                fontSize={lines.length === 1 ? '15' : '13'}
                fontWeight="900"
                letterSpacing="0.8"
                fontFamily="Epilogue, sans-serif"
              >
                {line}
              </text>
            ))}
            <text x="110" y="137" textAnchor="middle" fill={ink} fontSize="8.4" fontWeight="700" fontFamily="Inter, sans-serif">
              {subAction}
            </text>
            <line x1="42" y1="146" x2="178" y2="146" stroke={ink} strokeWidth="1.6" />

            <text x="110" y="164" textAnchor="middle" fill={ink} fontSize="9.5" fontWeight="800" letterSpacing="1.6" fontFamily="ui-monospace, monospace">
              {bottomLabel.slice(0, 20)}
            </text>
          </>
        )}

        {/* 4. ROUNDED CUSTOMS HORIZONTAL BOX (Ref 1: Istanbul / Carbon Neutral rectangle) */}
        {shape === 'customs' && (
          <>
            <rect x="12" y="46" width="196" height="128" rx="18" fill={earned ? palette.soft : 'transparent'} stroke={ink} strokeWidth="3.5" strokeDasharray="48 3 34 2" />
            <rect x="20" y="54" width="180" height="112" rx="12" fill="#FFF9F0" fillOpacity="0.9" stroke={ink} strokeWidth="1.5" />

            {/* Corner diamonds */}
            {[[32, 66], [188, 66], [32, 154], [188, 154]].map(([cx, cy]) => (
              <polygon key={`${cx}-${cy}`} points={`${cx},${cy - 4} ${cx + 4},${cy} ${cx},${cy + 4} ${cx - 4},${cy}`} fill={ink} />
            ))}

            <text x="110" y="75" textAnchor="middle" fill={ink} fontSize="9.2" fontWeight="800" letterSpacing="2" fontFamily="ui-monospace, monospace">
              {topLabel.slice(0, 20)}
            </text>
            <line x1="36" y1="84" x2="184" y2="84" stroke={ink} strokeWidth="1.4" />

            {lines.map((line, idx) => (
              <text
                key={line + idx}
                x="110"
                y={lines.length === 1 ? 111 : 103 + idx * 15}
                textAnchor="middle"
                fill={ink}
                fontSize={lines.length === 1 ? '15.5' : '13'}
                fontWeight="900"
                letterSpacing="1"
                fontFamily="Epilogue, sans-serif"
              >
                {line}
              </text>
            ))}

            <text x="110" y="134" textAnchor="middle" fill={ink} fontSize="8.6" fontWeight="700" fontFamily="Inter, sans-serif">
              {subAction}
            </text>
            <line x1="36" y1="143" x2="184" y2="143" stroke={ink} strokeWidth="1.4" />

            <text x="110" y="158" textAnchor="middle" fill={ink} fontSize="9.2" fontWeight="800" letterSpacing="1.6" fontFamily="ui-monospace, monospace">
              {bottomLabel.slice(0, 22)}
            </text>
          </>
        )}

        {/* 5. TRIANGLE EXPEDITION STAMP (Ref 1: Florence / San Francisco) */}
        {shape === 'triangle' && (
          <>
            <polygon points="110,16 204,188 16,188" fill={earned ? palette.soft : 'transparent'} stroke={ink} strokeWidth="3.6" strokeLinejoin="round" strokeDasharray="44 3 32 2" />
            <polygon points="110,30 191,180 29,180" fill="#FFF9F0" fillOpacity="0.9" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />

            <text x="110" y="76" textAnchor="middle" fill={ink} fontSize="10" fontWeight="800">★</text>
            <text x="110" y="94" textAnchor="middle" fill={ink} fontSize="8.2" fontWeight="800" letterSpacing="1.4" fontFamily="ui-monospace, monospace">
              {topLabel.slice(0, 16)}
            </text>

            <line x1="60" y1="103" x2="160" y2="103" stroke={ink} strokeWidth="1.4" />
            {lines.map((line, idx) => (
              <text
                key={line + idx}
                x="110"
                y={lines.length === 1 ? 125 : 119 + idx * 14}
                textAnchor="middle"
                fill={ink}
                fontSize={lines.length === 1 ? '13.5' : '11.5'}
                fontWeight="900"
                letterSpacing="0.7"
                fontFamily="Epilogue, sans-serif"
              >
                {line}
              </text>
            ))}
            <text x="110" y="149" textAnchor="middle" fill={ink} fontSize="8" fontWeight="700" fontFamily="Inter, sans-serif">
              {subAction}
            </text>
            <line x1="44" y1="158" x2="176" y2="158" stroke={ink} strokeWidth="1.4" />
            <text x="110" y="172" textAnchor="middle" fill={ink} fontSize="8.8" fontWeight="800" letterSpacing="1.4" fontFamily="ui-monospace, monospace">
              {bottomLabel.slice(0, 18)}
            </text>
          </>
        )}
      </g>
    </svg>
  )
}
