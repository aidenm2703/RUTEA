import { useState } from 'react'

const ROLE_COLORS = {
  traveler: '#10B981',
  business: '#0EA5E9',
  admin: '#6366F1',
  moderator: '#F59E0B',
  auditor: '#EC4899',
}

const ROLE_LABELS = {
  traveler: 'Viajeros',
  business: 'Negocios',
  admin: 'Admins',
  moderator: 'Moderadores',
  auditor: 'Auditores',
}

const PALETTE = ['#10B981', '#0EA5E9', '#6366F1', '#F59E0B', '#EC4899', '#14B8A6']

export function KpiSparkline({ seed = 1, color = '#10B981' }) {
  const base = [18, 26, 22, 34, 29, 41, 38, 48]
  const points = base.map((val, idx) => {
    const wave = ((seed * 7 + idx * 11) % 13) - 6
    return Math.max(8, Math.min(54, val + wave))
  })
  const w = 96
  const h = 30
  const step = w / (points.length - 1)
  const coords = points.map((v, i) => [+(i * step).toFixed(1), +(h - (v / 56) * (h - 4) - 2).toFixed(1)])
  const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ')
  const area = `${line} L ${w} ${h} L 0 ${h} Z`
  const [lastX, lastY] = coords[coords.length - 1]
  const gradId = `spark-${seed}-${color.replace('#', '')}`

  return (
    <svg className="adm-sparkline" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} className="adm-spark-area" />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="adm-spark-line" />
      <circle cx={lastX} cy={lastY} r="3" fill={color} className="adm-spark-dot" />
    </svg>
  )
}

export function AnimatedAreaChart({ title, subtitle, series = [] }) {
  const [hovered, setHovered] = useState(null)

  const safeSeries = series.length >= 2
    ? series
    : [
        { label: 'Mes -3', value: 0 },
        { label: 'Mes -2', value: 0 },
        { label: 'Mes -1', value: series[0]?.value ?? 0 },
        { label: series[0]?.label || 'Actual', value: series[0]?.value ?? 0 },
      ]

  const w = 520
  const h = 190
  const padL = 34
  const padR = 16
  const padT = 18
  const padB = 30
  const plotW = w - padL - padR
  const plotH = h - padT - padB

  const maxVal = Math.max(4, ...safeSeries.map((d) => Number(d.value) || 0))
  const stepX = plotW / Math.max(1, safeSeries.length - 1)

  const pts = safeSeries.map((d, idx) => {
    const val = Number(d.value) || 0
    const x = padL + idx * stepX
    const y = padT + plotH - (val / maxVal) * plotH
    return { ...d, val, x: +x.toFixed(1), y: +y.toFixed(1) }
  })

  // Smooth cubic bezier path
  const linePath = pts.reduce((acc, pt, idx, arr) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`
    const prev = arr[idx - 1]
    const cx = +((prev.x + pt.x) / 2).toFixed(1)
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`
  }, '')

  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`
  const gridTicks = [0, 0.33, 0.66, 1]

  return (
    <section className="adm-chart-card">
      <div className="adm-chart-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <span className="adm-live-chip">
          <span className="adm-live-pulse" aria-hidden="true" /> Tendencia en vivo
        </span>
      </div>

      <div className="adm-area-wrap">
        <svg viewBox={`0 0 ${w} ${h}`} className="adm-area-svg" role="img" aria-label={title}>
          <defs>
            <linearGradient id="admAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.34" />
              <stop offset="65%" stopColor="#0EA5E9" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="admStrokeGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>

          {gridTicks.map((t) => {
            const y = +(padT + plotH * (1 - t)).toFixed(1)
            const tickVal = Math.round(maxVal * t)
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} className="adm-grid-line" />
                <text x={padL - 8} y={y + 3} textAnchor="end" className="adm-axis-text">
                  {tickVal}
                </text>
              </g>
            )
          })}

          <path d={areaPath} fill="url(#admAreaGrad)" className="adm-area-fill" />
          <path d={linePath} fill="none" stroke="url(#admStrokeGrad)" strokeWidth="2.8" strokeLinecap="round" className="adm-area-stroke" />

          {pts.map((pt, idx) => {
            const isHot = hovered === idx
            return (
              <g
                key={`${pt.label}-${idx}`}
                className="adm-point-group"
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
              >
                <line
                  x1={pt.x}
                  y1={padT}
                  x2={pt.x}
                  y2={padT + plotH}
                  className={`adm-hover-guide${isHot ? ' is-visible' : ''}`}
                />
                <circle cx={pt.x} cy={pt.y} r={isHot ? 6 : 4} className="adm-area-point" />
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                <text x={pt.x} y={h - 8} textAnchor="middle" className="adm-axis-text">
                  {pt.label}
                </text>
              </g>
            )
          })}
        </svg>

        {hovered !== null && pts[hovered] && (
          <div className="adm-chart-tooltip" role="status">
            <span>{pts[hovered].label}</span>
            <strong>{pts[hovered].val} visitas</strong>
          </div>
        )}
      </div>
    </section>
  )
}

export function AnimatedDonutChart({ title, subtitle, segments = [], centerLabel = 'Total' }) {
  const [activeIdx, setActiveIdx] = useState(null)
  const total = segments.reduce((sum, s) => sum + (Number(s.value) || 0), 0)
  const radius = 56
  const circumference = 2 * Math.PI * radius

  const arcs = segments.reduce((acc, seg, idx) => {
    const val = Number(seg.value) || 0
    const fraction = total > 0 ? val / total : 0
    const prevCumulative = acc.length > 0 ? acc[acc.length - 1].endFraction : 0
    const dashLen = fraction * circumference
    const offset = -prevCumulative * circumference
    const color = ROLE_COLORS[seg.key] || seg.color || PALETTE[idx % PALETTE.length]
    const label = ROLE_LABELS[seg.key] || seg.label || seg.key
    acc.push({ ...seg, val, fraction, endFraction: prevCumulative + fraction, dashLen, offset, color, label })
    return acc
  }, [])

  const focused = activeIdx !== null ? arcs[activeIdx] : null

  return (
    <section className="adm-chart-card">
      <div className="adm-chart-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      <div className="adm-donut-layout">
        <div className="adm-donut-ring-wrap">
          <svg viewBox="0 0 150 150" className="adm-donut-svg" role="img" aria-label={title}>
            <circle cx="75" cy="75" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="16" />
            {arcs.map((arc, idx) => (
              <circle
                key={`${arc.label}-${idx}`}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={activeIdx === idx ? 19 : 16}
                strokeDasharray={`${Math.max(0, arc.dashLen - 2)} ${circumference}`}
                strokeDashoffset={arc.offset}
                transform="rotate(-90 75 75)"
                className="adm-donut-arc"
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              />
            ))}
          </svg>
          <div className="adm-donut-center">
            <strong>{focused ? focused.val : total}</strong>
            <span>{focused ? focused.label : centerLabel}</span>
          </div>
        </div>

        <ul className="adm-donut-legend">
          {arcs.length === 0 ? (
            <li className="adm-legend-empty">Sin datos todavía.</li>
          ) : (
            arcs.map((arc, idx) => (
              <li
                key={`${arc.label}-${idx}`}
                className={activeIdx === idx ? 'is-active' : ''}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              >
                <span className="adm-legend-dot" style={{ background: arc.color }} />
                <span className="adm-legend-name">{arc.label}</span>
                <strong>{arc.val}</strong>
                <small>{Math.round(arc.fraction * 100)}%</small>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  )
}

export function AnimatedBarChart({ title, subtitle, items = [], tone = 'emerald' }) {
  const max = Math.max(1, ...items.map((item) => Number(item.value) || 0))
  return (
    <section className="adm-chart-card">
      <div className="adm-chart-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="adm-chart-empty">Todavía no hay suficientes datos registrados.</p>
      ) : (
        <ul className="adm-anim-bars">
          {items.slice(0, 6).map((item, idx) => {
            const pct = Math.max(6, Math.round(((Number(item.value) || 0) / max) * 100))
            return (
              <li key={`${item.label}-${idx}`} style={{ '--bar-delay': `${idx * 70}ms` }}>
                <div className="adm-anim-bar-top">
                  <span className="adm-anim-bar-label">{item.label}</span>
                  <span className="adm-anim-bar-val">
                    <strong>{item.value}</strong>
                    {item.note && <small> · {item.note}</small>}
                  </span>
                </div>
                <div className="adm-anim-bar-track">
                  <span className={`adm-anim-bar-fill is-${tone}`} style={{ width: `${pct}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
