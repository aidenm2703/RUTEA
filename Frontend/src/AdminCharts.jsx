import { useEffect, useId, useMemo, useState } from 'react'
import { BarChart3, TrendingUp } from 'lucide-react'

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

export function AnimatedNumber({ value, suffix = '' }) {
  const numeric = Number(value)
  const isValid = value !== null && value !== undefined && value !== '' && Number.isFinite(numeric)
  const [display, setDisplay] = useState(isValid ? numeric : 0)

  useEffect(() => {
    if (!isValid) return undefined
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced || numeric === 0) {
      const id = window.requestAnimationFrame(() => setDisplay(numeric))
      return () => window.cancelAnimationFrame(id)
    }

    const duration = 680
    const start = performance.now()
    let rafId = 0

    const tick = (now) => {
      const elapsed = now - start
      const t = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(numeric * eased))
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [isValid, numeric])

  if (!isValid) return '—'
  return `${display.toLocaleString('es-CR')}${suffix}`
}

function buildSmoothPath(coords) {
  return coords.reduce((acc, [x, y], idx, arr) => {
    if (idx === 0) return `M ${x} ${y}`
    const [px, py] = arr[idx - 1]
    const cx = +((px + x) / 2).toFixed(1)
    return `${acc} C ${cx} ${py}, ${cx} ${y}, ${x} ${y}`
  }, '')
}

export function KpiSparkline({ seed = 1, color = '#10B981' }) {
  const uid = useId().replace(/:/g, '')
  const base = [18, 25, 21, 33, 28, 40, 37, 49]
  const points = base.map((val, idx) => {
    const wave = ((seed * 7 + idx * 11) % 13) - 6
    return Math.max(10, Math.min(54, val + wave))
  })
  const w = 140
  const h = 34
  const padX = 4
  const step = (w - padX * 2) / (points.length - 1)
  const coords = points.map((v, i) => [
    +(padX + i * step).toFixed(1),
    +(h - (v / 58) * (h - 8) - 4).toFixed(1),
  ])
  const line = buildSmoothPath(coords)
  const area = `${line} L ${coords[coords.length - 1][0]} ${h} L ${coords[0][0]} ${h} Z`
  const [lastX, lastY] = coords[coords.length - 1]
  const gradId = `spark-grad-${uid}`

  return (
    <svg
      className="adm-sparkline"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.26" />
          <stop offset="100%" stopColor={color} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} className="adm-spark-area" />
      <path
        d={line}
        pathLength="100"
        fill="none"
        stroke={color}
        strokeWidth="2.15"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="adm-spark-line"
      />
      <circle cx={lastX} cy={lastY} r="5.5" fill={color} opacity="0.22" className="adm-spark-halo" />
      <circle cx={lastX} cy={lastY} r="3" fill={color} stroke="#ffffff" strokeWidth="1.4" className="adm-spark-dot" />
    </svg>
  )
}

export function AnimatedAreaChart({ title, subtitle, series = [] }) {
  const uid = useId().replace(/:/g, '')
  const [hovered, setHovered] = useState(null)

  const safeSeries = useMemo(() => (
    series.length >= 2
      ? series
      : [
          { label: 'Mes -3', value: 0 },
          { label: 'Mes -2', value: 0 },
          { label: 'Mes -1', value: series[0]?.value ?? 0 },
          { label: series[0]?.label || 'Actual', value: series[0]?.value ?? 0 },
        ]
  ), [series])

  const totalVisits = useMemo(
    () => safeSeries.reduce((sum, item) => sum + (Number(item.value) || 0), 0),
    [safeSeries],
  )
  const peakPoint = useMemo(
    () => safeSeries.reduce((best, cur) => ((Number(cur.value) || 0) >= (Number(best.value) || 0) ? cur : best), safeSeries[0]),
    [safeSeries],
  )

  const w = 540
  const h = 212
  const padL = 38
  const padR = 20
  const padT = 22
  const padB = 34
  const plotW = w - padL - padR
  const plotH = h - padT - padB

  const rawMax = Math.max(4, ...safeSeries.map((d) => Number(d.value) || 0))
  const maxVal = Math.ceil(rawMax / 4) * 4
  const stepX = plotW / Math.max(1, safeSeries.length - 1)

  const pts = safeSeries.map((d, idx) => {
    const val = Number(d.value) || 0
    const x = padL + idx * stepX
    const y = padT + plotH - (val / maxVal) * plotH
    const prevVal = idx > 0 ? (Number(safeSeries[idx - 1].value) || 0) : null
    const delta = prevVal === null ? null : val - prevVal
    return { ...d, val, delta, x: +x.toFixed(1), y: +y.toFixed(1) }
  })

  const linePath = buildSmoothPath(pts.map((p) => [p.x, p.y]))
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`
  const gridTicks = [0, 0.25, 0.5, 0.75, 1]
  const areaGradId = `adm-area-grad-${uid}`
  const strokeGradId = `adm-stroke-grad-${uid}`

  const activePt = hovered !== null ? pts[hovered] : null
  const tooltipLeftPct = activePt ? Math.min(82, Math.max(18, (activePt.x / w) * 100)) : 50
  const tooltipTopPct = activePt ? Math.max(8, ((activePt.y - 16) / h) * 100) : 12

  return (
    <section className="adm-chart-card adm-chart-card--area">
      <div className="adm-chart-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="adm-chart-head-pills">
          <span className="adm-stat-chip">
            <TrendingUp size={13} aria-hidden="true" />
            <strong><AnimatedNumber value={totalVisits} /></strong> total
          </span>
          <span className="adm-live-chip">
            <span className="adm-live-pulse" aria-hidden="true" /> Tendencia en vivo
          </span>
        </div>
      </div>

      <div className="adm-area-wrap">
        <svg viewBox={`0 0 ${w} ${h}`} className="adm-area-svg" role="img" aria-label={title}>
          <defs>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
              <stop offset="55%" stopColor="#0EA5E9" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={strokeGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="52%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#14B8A6" />
            </linearGradient>
          </defs>

          {gridTicks.map((t) => {
            const y = +(padT + plotH * (1 - t)).toFixed(1)
            const tickVal = Math.round(maxVal * t)
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} className="adm-grid-line" />
                <text x={padL - 10} y={y + 3.5} textAnchor="end" className="adm-axis-text">
                  {tickVal}
                </text>
              </g>
            )
          })}

          <path d={areaPath} fill={`url(#${areaGradId})`} className="adm-area-fill" />
          <path
            d={linePath}
            pathLength="100"
            fill="none"
            stroke={`url(#${strokeGradId})`}
            strokeWidth="3"
            strokeLinecap="round"
            className="adm-area-stroke"
          />
          <path
            d={linePath}
            pathLength="100"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="adm-area-sheen"
          />

          {pts.map((pt, idx) => {
            const isHot = hovered === idx
            return (
              <g
                key={`${pt.label}-${idx}`}
                className={`adm-point-group${isHot ? ' is-hot' : ''}`}
                style={{ '--pt-delay': `${180 + idx * 65}ms` }}
                tabIndex={0}
                role="button"
                aria-label={`${pt.label}: ${pt.val} visitas`}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(idx)}
                onBlur={() => setHovered(null)}
              >
                <line
                  x1={pt.x}
                  y1={padT}
                  x2={pt.x}
                  y2={padT + plotH}
                  className={`adm-hover-guide${isHot ? ' is-visible' : ''}`}
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHot ? 11 : 0}
                  className="adm-area-point-halo"
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHot ? 5.5 : 4.2}
                  className="adm-area-point"
                />
                <rect
                  x={pt.x - stepX / 2}
                  y={padT}
                  width={Math.max(24, stepX)}
                  height={plotH + padB}
                  fill="transparent"
                />
                <text x={pt.x} y={h - 9} textAnchor="middle" className={`adm-axis-text${isHot ? ' is-hot' : ''}`}>
                  {pt.label}
                </text>
              </g>
            )
          })}
        </svg>

        {totalVisits === 0 && (
          <div className="adm-area-zero-banner" aria-hidden="true">
            <span>Sin visitas registradas en el período · El gráfico se activa con cada sello del pasaporte</span>
          </div>
        )}

        {activePt && (
          <div
            className="adm-chart-tooltip is-floating"
            role="status"
            style={{ left: `${tooltipLeftPct}%`, top: `${tooltipTopPct}%` }}
          >
            <span className="adm-tt-label">{activePt.label}</span>
            <strong>{activePt.val} {activePt.val === 1 ? 'visita' : 'visitas'}</strong>
            {activePt.delta !== null && activePt.delta !== 0 && (
              <em className={`adm-tt-delta ${activePt.delta > 0 ? 'is-up' : 'is-down'}`}>
                {activePt.delta > 0 ? `+${activePt.delta}` : activePt.delta}
              </em>
            )}
          </div>
        )}
      </div>

      {totalVisits > 0 && peakPoint && (
        <div className="adm-chart-foot">
          <span>Pico mensual: <strong>{peakPoint.label}</strong> ({peakPoint.value} visitas)</span>
          <span>Promedio: <strong>{(totalVisits / safeSeries.length).toFixed(1)}</strong> / mes</span>
        </div>
      )}
    </section>
  )
}

export function AnimatedDonutChart({ title, subtitle, segments = [], centerLabel = 'Total' }) {
  const [activeIdx, setActiveIdx] = useState(null)
  const total = segments.reduce((sum, s) => sum + (Number(s.value) || 0), 0)
  const radius = 56

  const arcs = segments.reduce((acc, seg, idx) => {
    const val = Number(seg.value) || 0
    const fraction = total > 0 ? val / total : 0
    const prevCumulative = acc.length > 0 ? acc[acc.length - 1].endFraction : 0
    const pctLen = fraction * 100
    const gap = segments.length > 1 && pctLen > 2.5 ? 1.3 : 0
    const color = ROLE_COLORS[seg.key] || seg.color || PALETTE[idx % PALETTE.length]
    const label = ROLE_LABELS[seg.key] || seg.label || seg.key
    acc.push({
      ...seg,
      val,
      fraction,
      pct: Math.round(fraction * 100),
      endFraction: prevCumulative + fraction,
      dashLen: Math.max(0, pctLen - gap),
      offset: -(prevCumulative * 100),
      color,
      label,
    })
    return acc
  }, [])

  const focused = activeIdx !== null ? arcs[activeIdx] : null

  return (
    <section className="adm-chart-card adm-chart-card--donut">
      <div className="adm-chart-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      <div className="adm-donut-layout">
        <div className="adm-donut-ring-wrap">
          <svg viewBox="0 0 156 156" className="adm-donut-svg" role="img" aria-label={title}>
            <circle cx="78" cy="78" r={radius} fill="none" stroke="#E8EEF5" strokeWidth="16" />
            {arcs.map((arc, idx) => {
              const isHot = activeIdx === idx
              const isDim = activeIdx !== null && activeIdx !== idx
              return (
                <circle
                  key={`${arc.label}-${idx}`}
                  cx="78"
                  cy="78"
                  r={radius}
                  pathLength="100"
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={isHot ? 20 : 16}
                  strokeDasharray={`${arc.dashLen} 100`}
                  strokeDashoffset={arc.offset}
                  transform="rotate(-90 78 78)"
                  className={`adm-donut-arc${isHot ? ' is-hot' : ''}${isDim ? ' is-dim' : ''}`}
                  style={{
                    '--arc-delay': `${idx * 110}ms`,
                    '--arc-color': arc.color,
                    '--arc-target-offset': arc.offset,
                  }}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                />
              )
            })}
          </svg>
          <div className="adm-donut-center">
            <strong>
              {focused ? focused.val : <AnimatedNumber value={total} />}
            </strong>
            <span>{focused ? focused.label : centerLabel}</span>
            {focused && <em className="adm-donut-pct-badge">{focused.pct}%</em>}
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
                style={{ '--bar-delay': `${idx * 85}ms` }}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              >
                <div className="adm-legend-row">
                  <span className="adm-legend-dot" style={{ background: arc.color }} />
                  <span className="adm-legend-name">{arc.label}</span>
                  <strong>{arc.val}</strong>
                  <small>{arc.pct}%</small>
                </div>
                <div className="adm-legend-bar-track">
                  <span
                    className="adm-legend-bar-fill"
                    style={{ width: `${Math.max(4, arc.pct)}%`, background: arc.color }}
                  />
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  )
}

export function AnimatedBarChart({ title, subtitle, items = [], tone = 'emerald', emptyHint }) {
  const [hoveredIdx, setHoveredIdx] = useState(null)
  const max = Math.max(1, ...items.map((item) => Number(item.value) || 0))
  const sum = items.reduce((acc, item) => acc + (Number(item.value) || 0), 0)

  return (
    <section className="adm-chart-card">
      <div className="adm-chart-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {items.length > 0 && (
          <span className="adm-stat-chip">
            Top {Math.min(6, items.length)}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="adm-chart-empty-box">
          <span className="adm-chart-empty-icon" aria-hidden="true">
            <BarChart3 size={18} />
          </span>
          <div>
            <strong>Sin actividad suficiente todavía</strong>
            <p className="adm-chart-empty">
              {emptyHint || 'Las barras animadas aparecerán automáticamente cuando haya registros.'}
            </p>
          </div>
        </div>
      ) : (
        <ul className="adm-anim-bars">
          {items.slice(0, 6).map((item, idx) => {
            const val = Number(item.value) || 0
            const pct = Math.max(6, Math.round((val / max) * 100))
            const share = sum > 0 ? Math.round((val / sum) * 100) : 0
            const isHot = hoveredIdx === idx
            return (
              <li
                key={`${item.label}-${idx}`}
                className={isHot ? 'is-hot' : ''}
                style={{ '--bar-delay': `${idx * 75}ms` }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <div className="adm-anim-bar-top">
                  <span className="adm-anim-bar-title">
                    <span className={`adm-rank-chip${idx < 3 ? ` is-top-${idx + 1}` : ''}`}>
                      #{idx + 1}
                    </span>
                    <span className="adm-anim-bar-label">{item.label}</span>
                  </span>
                  <span className="adm-anim-bar-val">
                    <strong>{val}</strong>
                    {item.note && <small> · {item.note}</small>}
                    {isHot && sum > 0 && <em className="adm-bar-share">{share}%</em>}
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

export function AnimatedRadialGauge({
  value = 0,
  label = 'Calidad',
  color = '#10B981',
  size = 112,
}) {
  const uid = useId().replace(/:/g, '')
  const clamped = Math.max(0, Math.min(100, Math.round(Number(value) || 0)))
  const radius = 42
  const gradId = `adm-gauge-${uid}`

  return (
    <div className="adm-gauge-wrap" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="adm-gauge-svg" role="img" aria-label={`${label}: ${clamped}%`}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor="#0EA5E9" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#E6EEF5" strokeWidth="9.5" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          pathLength="100"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeDasharray={`${clamped} 100`}
          transform="rotate(-90 50 50)"
          className="adm-gauge-arc"
        />
      </svg>
      <div className="adm-gauge-center">
        <strong><AnimatedNumber value={clamped} suffix="%" /></strong>
        <span>{label}</span>
      </div>
    </div>
  )
}
