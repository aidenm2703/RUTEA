import { useEffect, useId, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Globe,
  Lock,
  MapPin,
  Route as RouteIcon,
  Search,
  UserPlus,
  Users,
} from 'lucide-react'
import { api } from './services/api'
import ProvinceMap from './ProvinceMap'
import RuteaLoader from './RuteaLoader'
import RuteaWrappedModal from './RuteaWrappedModal'
import ProactiveNudge from './ProactiveNudge'
import AgentCard from './AgentCard'
import { AnimatedNumber } from './AdminCharts'
import './YearReview.css'

const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = [CURRENT_YEAR, CURRENT_YEAR - 1]
const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const MONTHS_FULL = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const PROVINCE_LABELS = {
  'san-jose': 'San José',
  alajuela: 'Alajuela',
  cartago: 'Cartago',
  heredia: 'Heredia',
  guanacaste: 'Guanacaste',
  puntarenas: 'Puntarenas',
  limon: 'Limón',
}

const CATEGORY_PALETTE = [
  { key: 'nature', label: 'Parques Nacionales', color: '#2D6F61' },
  { key: 'beach', label: 'Playas', color: '#173F4A' },
  { key: 'food', label: 'Gastronomía', color: '#C86D4A' },
  { key: 'culture', label: 'Cultura', color: '#C98A2B' },
  { key: 'viewpoint', label: 'Miradores y rutas', color: '#6B3FA0' },
]

const VISIBILITY_LABELS = { friends: 'Privada', public: 'Pública' }

function classifyVisitCategory(visit) {
  const cat = String(visit.category || '').toLowerCase()
  if (cat === 'beach') return 'beach'
  if (['restaurant', 'cafe', 'soda', 'gastronomy', 'food'].includes(cat)) return 'food'
  if (['museum', 'culture', 'heritage', 'theatre', 'theater', 'library', 'church'].includes(cat)) return 'culture'
  if (['viewpoint', 'waterfall', 'adventure', 'lodging', 'trail'].includes(cat)) return 'viewpoint'
  if (['national_park', 'nature_reserve', 'garden', 'park', 'volcano'].includes(cat)) return 'nature'

  const hay = `${cat} ${visit.place_name || ''} ${visit.place_slug || ''}`.toLowerCase()
  if (/playa|bahia|bahía|costa|cahuita|manuel antonio|tamarindo|jaco|jacó|marino/.test(hay)) return 'beach'
  if (/soda|café|cafe|restaur|mercado|gastro|comida|chifrijo|casado|bar/.test(hay)) return 'food'
  if (/museo|teatro|iglesia|basilica|basílica|cultura|monumento|ruina|fortin|fortín|jade|biblioteca/.test(hay)) return 'culture'
  if (/mirador|catarata|sendero|puente|lago|laguna|hotel|alojamiento|cabina|resort/.test(hay)) return 'viewpoint'
  return 'nature'
}

function getKmEquivalence(km) {
  if (!km || km <= 0) return 'Registrá tu primera visita para calcular tu ruta'
  if (km < 60) return 'Equivalente a cruzar el Valle Central'
  if (km < 160) return 'Equivalente a viajar de San José al Volcán Arenal'
  if (km < 300) return 'Equivalente a recorrer de San José a Guanacaste'
  if (km < 550) return 'Equivalente a cruzar Costa Rica de costa a costa'
  return '¡Más que recorrer Costa Rica de frontera a frontera!'
}

function getArchetype(categories, stats) {
  if (!stats.visits) {
    return {
      title: 'Pionero de Bitácora',
      description: 'Tu pasaporte está listo para sellar tus primeras aventuras por las 7 provincias de Costa Rica.',
    }
  }
  const top = categories[0]?.key || 'nature'
  if (top === 'beach') {
    return {
      title: 'Cazador de Atardeceres',
      description: 'Tu brújula apunta al Pacífico y al Caribe: arenas tibias, brisa salada y horizonte abierto.',
    }
  }
  if (top === 'food') {
    return {
      title: 'Explorador Gastronómico',
      description: 'Conocés Costa Rica a través de sus sodas, cafés de altura, mercados y sabores locales.',
    }
  }
  if (top === 'culture') {
    return {
      title: 'Guardián Cultural',
      description: 'Buscás la historia viva en museos, arquitectura patrimonial y tradiciones ticas.',
    }
  }
  return {
    title: 'Guardabosques de Altura',
    description: 'Preferís volcanes, bosques nubosos, senderos y parques nacionales llenos de biodiversidad.',
  }
}

function buildSparklineGeometry(values, width = 128, height = 36) {
  const max = Math.max(1, ...values)
  const padX = 4
  const stepX = (width - padX * 2) / Math.max(1, values.length - 1)
  const coords = values.map((v, idx) => [
    Number((padX + idx * stepX).toFixed(1)),
    Number((height - 5 - (v / max) * (height - 11)).toFixed(1)),
  ])
  const line = coords.reduce((acc, [x, y], idx, arr) => {
    if (idx === 0) return `M ${x} ${y}`
    const [px, py] = arr[idx - 1]
    const cx = Number(((px + x) / 2).toFixed(1))
    return `${acc} C ${cx} ${py}, ${cx} ${y}, ${x} ${y}`
  }, '')
  const last = coords[coords.length - 1] || [width - padX, height - 5]
  const area = `${line} L ${last[0]} ${height} L ${coords[0][0]} ${height} Z`
  return { line, area, lastX: last[0], lastY: last[1] }
}

function RadialRing({ percent, color, size = 52, stroke = 5.5 }) {
  const r = (size - stroke) / 2
  const clamped = Math.max(0, Math.min(100, percent))
  return (
    <svg className="yr-ring-svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(23, 63, 74, 0.1)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        pathLength="100"
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${clamped} 100`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="yr-ring-arc"
      />
    </svg>
  )
}

function CategoryDonut({ categories, totalVisits, activeKey, onHover }) {
  const size = 140
  const stroke = 17
  const r = (size - stroke) / 2
  const nonZeroCount = categories.filter((c) => c.percent > 0).length
  const segments = categories.reduce((acc, cat) => {
    const pctLen = totalVisits > 0 ? cat.percent : 0
    const prevCum = acc.length > 0 ? acc[acc.length - 1].endPct : 0
    const gap = nonZeroCount > 1 && pctLen > 2.5 ? 1.4 : 0
    acc.push({
      ...cat,
      dashLen: Math.max(0, pctLen - gap),
      offset: -prevCum,
      endPct: prevCum + pctLen,
    })
    return acc
  }, [])

  const focused = activeKey ? segments.find((s) => s.key === activeKey) : null

  return (
    <div className="yr-donut-wrap">
      <svg className="yr-donut-svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(23, 63, 74, 0.1)" strokeWidth={stroke} />
        {totalVisits > 0 && segments.map((seg, idx) => {
          const isHot = activeKey === seg.key
          const isDim = activeKey !== null && activeKey !== seg.key
          return (
            <circle
              key={seg.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              pathLength="100"
              fill="none"
              stroke={seg.color}
              strokeWidth={isHot ? stroke + 4 : stroke}
              strokeDasharray={`${seg.dashLen} 100`}
              strokeDashoffset={seg.offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              className={`yr-donut-arc${isHot ? ' is-hot' : ''}${isDim ? ' is-dim' : ''}`}
              style={{
                '--arc-delay': `${idx * 100}ms`,
                '--arc-target-offset': seg.offset,
              }}
              onMouseEnter={() => onHover?.(seg.key)}
              onMouseLeave={() => onHover?.(null)}
            />
          )
        })}
      </svg>
      <div className="yr-donut-center">
        <strong>{focused ? focused.count : <AnimatedNumber value={totalVisits} />}</strong>
        <span>{focused ? focused.label : 'Visitas'}</span>
        {focused && <em className="yr-donut-pct">{focused.percent}%</em>}
      </div>
    </div>
  )
}

function getInitials(name) {
  return String(name || 'CR')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'CR'
}

export default function YearReview({ token }) {
  const sparkGradId = useId().replace(/:/g, '')
  const [year, setYear] = useState(CURRENT_YEAR)
  const [review, setReview] = useState(null)
  const [profile, setProfile] = useState(null)
  const [friends, setFriends] = useState({ friends: [], incoming: [], outgoing: [] })
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [friendId, setFriendId] = useState('')
  const [preview, setPreview] = useState(false)
  const [selectedMonth, setSelectedMonth] = useState(null)
  const [hoveredCat, setHoveredCat] = useState(null)
  const [wrappedOpen, setWrappedOpen] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const path = friendId
      ? `me/friends/${encodeURIComponent(friendId)}/year-in-review?year=${year}`
      : `me/year-in-review?year=${year}${preview ? '&preview=true' : ''}`
    Promise.all([
      api(path, { token, signal: controller.signal }),
      api('me/friends', { token, signal: controller.signal }),
      api('me/profile', { token, signal: controller.signal }).catch(() => null),
    ]).then(([data, people, meProfile]) => {
      if (controller.signal.aborted) return
      setReview(data)
      setFriends(people)
      if (meProfile) setProfile(meProfile)
      setError('')
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message)
    })
    return () => controller.abort()
  }, [token, year, preview, friendId, reload])

  async function searchTravelers(event) {
    event.preventDefault()
    try {
      setResults((await api(`me/friends?q=${encodeURIComponent(search)}`, { token })).results)
    } catch (failure) {
      setError(failure.message)
    }
  }

  async function mutate(path, method, body) {
    setError('')
    setStatus('')
    try {
      await api(path, { token, method, body })
      setStatus('Cambios guardados en tu bitácora.')
      setReload((value) => value + 1)
    } catch (failure) {
      setError(failure.message)
    }
  }

  const analytics = useMemo(() => {
    if (!review) return null
    const visits = review.visits || []
    const monthlyCounts = Array(12).fill(0)
    const monthlyProvinces = Array.from({ length: 12 }, () => new Set())
    const provinceCounts = new Map()
    const categoryCounts = new Map(CATEGORY_PALETTE.map((c) => [c.key, 0]))
    const placeCounts = new Map()

    visits.forEach((v) => {
      const m = Number(String(v.visited_on || '').slice(5, 7)) - 1
      if (m >= 0 && m < 12) {
        monthlyCounts[m] += 1
        if (v.province_slug) monthlyProvinces[m].add(PROVINCE_LABELS[v.province_slug] || v.province_slug)
      }
      if (v.province_slug) {
        provinceCounts.set(v.province_slug, (provinceCounts.get(v.province_slug) || 0) + 1)
      }
      const catKey = classifyVisitCategory(v)
      categoryCounts.set(catKey, (categoryCounts.get(catKey) || 0) + 1)
      if (v.place_name) {
        placeCounts.set(v.place_name, (placeCounts.get(v.place_name) || 0) + 1)
      }
    })

    let peakMonthIndex = 0
    monthlyCounts.forEach((c, idx) => {
      if (c > monthlyCounts[peakMonthIndex]) peakMonthIndex = idx
    })

    const totalVisits = visits.length
    const topProvinces = [...provinceCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([slug, count]) => ({
        slug,
        name: PROVINCE_LABELS[slug] || slug,
        count,
        percent: totalVisits > 0 ? Math.round((count / totalVisits) * 100) : 0,
      }))

    const categories = CATEGORY_PALETTE.map((cat) => {
      const count = categoryCounts.get(cat.key) || 0
      return {
        ...cat,
        count,
        percent: totalVisits > 0 ? Math.round((count / totalVisits) * 100) : 0,
      }
    }).sort((a, b) => b.count - a.count)

    const topPlaces = [...placeCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name)

    const visitedProvinceSlugs = [...provinceCounts.keys()]
    const archetype = getArchetype(categories, review.stats)

    return {
      stats: review.stats,
      monthlyCounts,
      monthlyProvinces: monthlyProvinces.map((set) => [...set].slice(0, 2).join(' & ')),
      peakMonthIndex,
      peakMonthLabel: MONTHS_FULL[peakMonthIndex],
      peakMonthCount: monthlyCounts[peakMonthIndex],
      topProvinces,
      topProvince: topProvinces[0] || null,
      visitedProvinceSlugs,
      categories,
      topPlaces,
      archetype,
      kmEquivalence: getKmEquivalence(review.stats.estimatedKm),
      stampsCount: review.stamps?.length || 0,
      featuredStamp: review.stamps?.[0] || null,
      featuredPhoto: review.photos?.[0] || null,
    }
  }, [review])

  const readOnly = Boolean(friendId)
  const activeFriend = readOnly ? friends.friends.find((f) => String(f.other_id) === String(friendId)) : null
  const traveler = {
    name: activeFriend?.other_name || profile?.display_name || 'Explorador RUTEA',
    avatar: readOnly ? '' : (profile?.avatar_url || ''),
    homeProvince: readOnly ? '' : (PROVINCE_LABELS[profile?.home_province_slug] || ''),
  }
  const isPublicShare = review?.shareVisibility === 'friends'
  const activeMonth = selectedMonth ?? (analytics?.peakMonthCount > 0 ? analytics.peakMonthIndex : null)
  const maxBar = analytics ? Math.max(1, ...analytics.monthlyCounts) : 1
  const passportCode = `RUT-${year}-${String(friends.friendCode || '8841').slice(-4).toUpperCase()}`

  return (
    <section className="yr-page" aria-labelledby="year-review-title">
      <ProactiveNudge surface="resumen" token={token} />
      <AgentCard agentId="recuerdos" token={token} compact />

      {/* Cabecera editorial estilo Stitch */}
      <header className="yr-header">
        <div className="yr-header-left">
          <div className="yr-header-kicker">
            <span className="yr-code-pill">#CR-BITÁCORA-{year}</span>
            <span>Registro Oficial de Expediciones</span>
          </div>
          <h1 id="year-review-title">Resumen Anual de Expedición</h1>
        </div>

        <div className="yr-header-controls">
          {readOnly && (
            <button type="button" className="yr-ctrl-btn" onClick={() => setFriendId('')}>
              <ArrowLeft size={14} aria-hidden="true" /> Mi resumen
            </button>
          )}

          <div className="yr-year-seg" role="group" aria-label="Seleccionar año">
            {YEAR_OPTIONS.map((y) => (
              <button
                key={y}
                type="button"
                className={year === y ? 'is-active' : ''}
                onClick={() => { setYear(y); setSelectedMonth(null) }}
              >
                {y}
              </button>
            ))}
          </div>

          {!readOnly && review && (
            <button
              type="button"
              className="yr-ctrl-btn"
              onClick={() => mutate('me/year-in-review/share', 'POST', {
                year,
                visibility: isPublicShare ? 'private' : 'friends',
              })}
              title="Cambiar privacidad del resumen anual"
            >
              {isPublicShare ? <Globe size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
              <span>{isPublicShare ? 'Amistades' : 'Solo yo'}</span>
            </button>
          )}

          {!readOnly && (
            <select
              className="yr-friend-select"
              aria-label="Ver resumen de un amigo"
              value={friendId}
              onChange={(e) => { setFriendId(e.target.value); setPreview(false) }}
            >
              <option value="">Ver resumen de un amigo</option>
              {friends.friends.map((person) => (
                <option key={person.other_id} value={person.other_id}>
                  {person.other_name}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      {/* Banner boleto punteado RUTEA Wrapped */}
      <section className="yr-wrapped-ticket" aria-label={`RUTEA Wrapped ${year}`}>
        <div className="yr-ticket-left">
          <div className="yr-ticket-stamp" aria-hidden="true">
            <span>CR</span>
            <strong>{String(year).slice(-2)}</strong>
          </div>
          <div>
            <p className="yr-ticket-eyebrow">PASE DE EXPEDICIÓN · EDICIÓN LIMITADA</p>
            <h2>Tu RUTEA Wrapped {year} está listo</h2>
            <p className="yr-ticket-sub">
              Reviví tus rutas, sellos y momentos inolvidables por Costa Rica
            </p>
          </div>
        </div>

        <div className="yr-ticket-right">
          <div className="yr-ticket-passport">
            <span>PASAPORTE N°</span>
            <strong>{passportCode}</strong>
          </div>
          <button
            type="button"
            className="yr-wrapped-btn"
            disabled={!analytics}
            onClick={() => setWrappedOpen(true)}
          >
            <span>Reproducir mi Wrapped</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      {!review && !error && (
        <RuteaLoader
          title="Preparando tu resumen del año…"
          subtitle="Calculando kilómetros, provincias, gráficas y postales de Costa Rica"
        />
      )}

      {error && <p className="field-note" role="alert">{error}</p>}
      {status && <p className="field-note" role="status">{status}</p>}

      {review && !review.available && !readOnly && (
        <div className="yr-preview-bar" role="status">
          <span>{review.message || `Vista previa oficial del resumen ${year}.`}</span>
          <button type="button" className="yr-ctrl-btn" onClick={() => setPreview((v) => !v)}>
            {preview ? 'Cerrar vista previa' : 'Activar vista previa'}
          </button>
        </div>
      )}

      {review && analytics && (
        <>
          {/* 5 KPI Cards con micro-gráficas animadas */}
          <div className="yr-kpi-grid" key={`kpis-${year}-${friendId || 'me'}`}>
            {/* 1. Destinos visitados */}
            <article className="yr-kpi-card" style={{ '--card-delay': '0ms' }}>
              <div className="yr-kpi-head">
                <span>Destinos visitados</span>
                <MapPin size={15} aria-hidden="true" />
              </div>
              <div className="yr-kpi-val">
                <strong><AnimatedNumber value={review.stats.places} /></strong>
                <small>/ 30 meta</small>
              </div>
              <div className="yr-kpi-bar">
                <i style={{ width: `${Math.min(100, Math.round((review.stats.places / 30) * 100))}%` }} />
              </div>
              <p className="yr-kpi-foot">
                {Math.min(100, Math.round((review.stats.places / 30) * 100))}% de tu meta anual
              </p>
            </article>

            {/* 2. Visitas registradas + Sparkline curvo animado */}
            <article className="yr-kpi-card" style={{ '--card-delay': '60ms' }}>
              <div className="yr-kpi-head">
                <span>Visitas registradas</span>
                <BookOpen size={15} aria-hidden="true" />
              </div>
              <div className="yr-kpi-val">
                <strong><AnimatedNumber value={review.stats.visits} /></strong>
                <small>en {year}</small>
              </div>
              {(() => {
                const spark = buildSparklineGeometry(analytics.monthlyCounts)
                return (
                  <svg className="yr-sparkline" viewBox="0 0 128 36" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                      <linearGradient id={`yr-spark-${sparkGradId}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2D6F61" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#2D6F61" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    <path d={spark.area} fill={`url(#yr-spark-${sparkGradId})`} className="yr-spark-area" />
                    <path
                      d={spark.line}
                      pathLength="100"
                      fill="none"
                      stroke="#2D6F61"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="yr-spark-line"
                    />
                    <circle cx={spark.lastX} cy={spark.lastY} r="5.5" fill="#2D6F61" opacity="0.22" className="yr-spark-halo" />
                    <circle cx={spark.lastX} cy={spark.lastY} r="3" fill="#2D6F61" stroke="#fffdf9" strokeWidth="1.4" className="yr-spark-dot" />
                  </svg>
                )
              })()}
              <p className="yr-kpi-foot">Últimos 12 meses</p>
            </article>

            {/* 3. Provincias + Anillo terracota animado */}
            <article className="yr-kpi-card yr-kpi-card--ring" style={{ '--card-delay': '120ms' }}>
              <div>
                <div className="yr-kpi-head">
                  <span>Provincias</span>
                </div>
                <div className="yr-kpi-val">
                  <strong><AnimatedNumber value={review.stats.provinces} /></strong>
                  <small>/ 7</small>
                </div>
                <p className="yr-kpi-foot">
                  {Math.round((review.stats.provinces / 7) * 100)}% del país
                </p>
              </div>
              <RadialRing percent={(review.stats.provinces / 7) * 100} color="#C86D4A" />
            </article>

            {/* 4. Cantones + Anillo ciruela animado */}
            <article className="yr-kpi-card yr-kpi-card--ring" style={{ '--card-delay': '180ms' }}>
              <div>
                <div className="yr-kpi-head">
                  <span>Cantones</span>
                </div>
                <div className="yr-kpi-val">
                  <strong><AnimatedNumber value={review.stats.cantons} /></strong>
                  <small>/ 84</small>
                </div>
                <p className="yr-kpi-foot">
                  {Math.round((review.stats.cantons / 84) * 100)}% explorados
                </p>
              </div>
              <RadialRing percent={(review.stats.cantons / 84) * 100} color="#6B3FA0" />
            </article>

            {/* 5. Kilómetros estimados */}
            <article className="yr-kpi-card" style={{ '--card-delay': '240ms' }}>
              <div className="yr-kpi-head">
                <span>Kilómetros estimados</span>
                <RouteIcon size={15} aria-hidden="true" />
              </div>
              <div className="yr-kpi-val">
                <strong><AnimatedNumber value={review.stats.estimatedKm} /></strong>
                <small>km</small>
              </div>
              <p className="yr-km-pill">{analytics.kmEquivalence}</p>
            </article>
          </div>

          {/* Gráficas editoriales principales (60% / 40%) */}
          <div className="yr-charts-row" key={`charts-${year}-${friendId || 'me'}`}>
            {/* Izquierda: Ritmo mensual */}
            <section className="yr-card yr-card--bars" aria-label="Ritmo de tus viajes por mes">
              <div className="yr-card-head">
                <div>
                  <span className="yr-card-eyebrow">FRECUENCIA MENSUAL</span>
                  <h2>Ritmo de tus viajes por mes</h2>
                </div>
                <span className="yr-peak-pill">
                  <i />
                  {analytics.peakMonthCount > 0
                    ? `Mes pico: ${analytics.peakMonthLabel} (${analytics.peakMonthCount} ${analytics.peakMonthCount === 1 ? 'visita' : 'visitas'})`
                    : 'Sin visitas aún'}
                </span>
              </div>

              {activeMonth !== null && (
                <div className="yr-bar-tooltip" role="status">
                  {MONTHS_FULL[activeMonth]}: {analytics.monthlyCounts[activeMonth]}{' '}
                  {analytics.monthlyCounts[activeMonth] === 1 ? 'visita' : 'visitas'}
                  {analytics.monthlyProvinces[activeMonth] ? ` · ${analytics.monthlyProvinces[activeMonth]}` : ''}
                </div>
              )}

              <div className="yr-bars-chart">
                {analytics.monthlyCounts.map((count, idx) => {
                  const isPeak = idx === analytics.peakMonthIndex && count > 0
                  const isSelected = idx === activeMonth
                  const heightPct = count > 0 ? Math.max(18, Math.round((count / maxBar) * 100)) : 7
                  return (
                    <button
                      key={MONTHS_SHORT[idx]}
                      type="button"
                      className={`yr-bar-col${isPeak ? ' is-peak' : ''}${isSelected ? ' is-selected' : ''}${count === 0 ? ' is-empty' : ''}`}
                      style={{ '--bar-delay': `${idx * 42}ms` }}
                      onClick={() => setSelectedMonth(idx)}
                      onMouseEnter={() => setSelectedMonth(idx)}
                      aria-label={`${MONTHS_FULL[idx]}: ${count} visitas`}
                    >
                      <span className="yr-bar-track">
                        <span className="yr-bar-val" aria-hidden="true">{count > 0 ? count : ''}</span>
                        <span className="yr-bar-fill" style={{ height: `${heightPct}%` }} />
                      </span>
                      <small>{MONTHS_SHORT[idx]}</small>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Derecha: Dona de categorías interactiva + Top provincias */}
            <section className="yr-card yr-card--dist" aria-label="Distribución por provincia y categoría">
              <div className="yr-card-head">
                <div>
                  <span className="yr-card-eyebrow">DISTRIBUCIÓN</span>
                  <h2>Tu huella por provincia y categoría</h2>
                </div>
              </div>

              <div className="yr-donut-row">
                <CategoryDonut
                  categories={analytics.categories}
                  totalVisits={review.stats.visits}
                  activeKey={hoveredCat}
                  onHover={setHoveredCat}
                />
                <ul className="yr-cat-legend">
                  {analytics.categories.map((cat, idx) => (
                    <li
                      key={cat.key}
                      className={hoveredCat === cat.key ? 'is-active' : ''}
                      style={{ '--bar-delay': `${idx * 80}ms` }}
                      onMouseEnter={() => setHoveredCat(cat.key)}
                      onMouseLeave={() => setHoveredCat(null)}
                    >
                      <div className="yr-cat-row">
                        <span className="yr-cat-dot" style={{ background: cat.color }} />
                        <span className="yr-cat-name">{cat.label}</span>
                        <strong>{cat.percent}%</strong>
                      </div>
                      <div className="yr-cat-bar-track">
                        <span
                          className="yr-cat-bar-fill"
                          style={{ width: `${Math.max(cat.count > 0 ? 6 : 0, cat.percent)}%`, background: cat.color }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="yr-top-provinces">
                <h3>Top provincias visitadas</h3>
                {analytics.topProvinces.length > 0 ? (
                  analytics.topProvinces.slice(0, 5).map((prov, idx) => (
                    <div key={prov.slug} className="yr-prov-bar-row" style={{ '--bar-delay': `${idx * 75}ms` }}>
                      <span>{prov.name}</span>
                      <div className="yr-prov-bar-track">
                        <i className="yr-prov-bar-fill" style={{ width: `${Math.max(12, prov.percent)}%` }} />
                      </div>
                      <strong>{prov.count}</strong>
                    </div>
                  ))
                ) : (
                  <p className="yr-muted-empty">Registrá tus visitas en Mi pasaporte para ver tu ranking por provincia.</p>
                )}
              </div>
            </section>
          </div>

          {/* Fila inferior: Mapa de calor + Postales + Círculo viajero */}
          <div className="yr-bottom-grid">
            {/* Izquierda: Mapa de Costa Rica */}
            <section className="yr-card yr-card--map" aria-label="Mapa de calor por provincia">
              <div className="yr-card-head">
                <div>
                  <span className="yr-card-eyebrow">CARTOGRAFÍA PERSONAL</span>
                  <h2>Mapa de calor por provincia</h2>
                </div>
                {analytics.topProvince && (
                  <span className="yr-destacada-pill">
                    Destacada: {analytics.topProvince.name}
                  </span>
                )}
              </div>

              <div className="yr-map-frame">
                <ProvinceMap
                  compact
                  provinces={Object.entries(PROVINCE_LABELS).map(([slug, name]) => ({
                    slug,
                    name,
                    visited: analytics.visitedProvinceSlugs.includes(slug),
                  }))}
                  visits={review.visits || []}
                  formatVisit={(v) => v?.place_name || v?.place_slug || 'Destino'}
                />
              </div>

              <div className="yr-heat-legend" aria-hidden="true">
                <span>Menor actividad</span>
                <div className="yr-heat-swatches">
                  <i style={{ background: '#EDE6D6' }} />
                  <i style={{ background: '#9AC3B6' }} />
                  <i style={{ background: '#579484' }} />
                  <i style={{ background: '#2D6F61' }} />
                  <i style={{ background: '#173F4A' }} />
                </div>
                <span>Mayor intensidad</span>
              </div>
            </section>

            {/* Derecha apilada: Postales + Círculo viajero */}
            <div className="yr-right-stack">
              <section className="yr-card" aria-label="Postales destacadas del año">
                <div className="yr-card-head">
                  <div>
                    <span className="yr-card-eyebrow">ARCHIVO FOTOGRÁFICO</span>
                    <h2>Postales destacadas del año</h2>
                  </div>
                  <span className="yr-count-link">
                    <Camera size={14} aria-hidden="true" /> {review.photos.length} fotos
                  </span>
                </div>

                {review.photos.length > 0 ? (
                  <div className="yr-polaroids-grid">
                    {review.photos.slice(0, 6).map((photo) => (
                      <figure key={photo.id} className="yr-polaroid-card">
                        <img src={photo.image_url} alt={photo.caption || photo.place_name} loading="lazy" />
                        <figcaption>
                          <strong>{photo.place_name || 'Costa Rica'}</strong>
                          <span>{photo.visited_on || year}</span>
                          {!readOnly && (
                            <select
                              aria-label={`Privacidad de foto en ${photo.place_name || 'Costa Rica'}`}
                              value={photo.visibility === 'public' ? 'public' : 'friends'}
                              onChange={(event) => mutate(`me/community-photos/${photo.id}/visibility`, 'PATCH', { visibility: event.target.value })}
                            >
                              {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                              ))}
                            </select>
                          )}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                ) : (
                  <p className="yr-muted-empty">
                    No hay postales guardadas en {year}. Subí fotos desde Comunidad para verlas enmarcadas aquí.
                  </p>
                )}
              </section>

              {!readOnly && (
                <section className="yr-card" aria-label="Círculo viajero">
                  <div className="yr-card-head">
                    <div>
                      <span className="yr-card-eyebrow">COMUNIDAD</span>
                      <h2>Círculo viajero</h2>
                    </div>
                    <span className="yr-count-link">
                      <Users size={14} aria-hidden="true" /> Comparativa {year}
                    </span>
                  </div>

                  <form className="yr-friend-search" onSubmit={searchTravelers}>
                    <input
                      aria-label="Buscar viajeros en RUTEA"
                      placeholder="Buscar viajero para comparar…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      minLength={2}
                    />
                    <button type="submit" className="yr-ctrl-btn">
                      <Search size={14} aria-hidden="true" /> Buscar
                    </button>
                  </form>

                  {results.length > 0 && (
                    <div className="yr-circle-list">
                      {results.map((person) => (
                        <div key={person.id} className="yr-circle-row">
                          <span className="yr-circle-av">{getInitials(person.display_name)}</span>
                          <div className="yr-circle-info">
                            <strong>{person.display_name}</strong>
                            <small>Viajero RUTEA</small>
                          </div>
                          <button type="button" className="yr-compare-btn" onClick={() => mutate(`me/friends/${person.id}`, 'POST', {})}>
                            <UserPlus size={13} aria-hidden="true" /> Agregar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {friends.incoming.length > 0 && (
                    <div className="yr-circle-list">
                      {friends.incoming.map((person) => (
                        <div key={person.other_id} className="yr-circle-row">
                          <span className="yr-circle-av yr-circle-av--warm">{getInitials(person.other_name)}</span>
                          <div className="yr-circle-info">
                            <strong>{person.other_name}</strong>
                            <small>Solicitud pendiente</small>
                          </div>
                          <button type="button" className="yr-compare-btn" onClick={() => mutate(`me/friends/${person.other_id}/accept`, 'POST', {})}>
                            Aceptar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {friends.friends.length > 0 ? (
                    <div className="yr-circle-list">
                      {friends.friends.map((person) => (
                        <div key={person.other_id} className="yr-circle-row">
                          <span className="yr-circle-av">{getInitials(person.other_name)}</span>
                          <div className="yr-circle-info">
                            <strong>{person.other_name}</strong>
                            <small>Bitácora compartida · {year}</small>
                          </div>
                          <button
                            type="button"
                            className="yr-compare-btn"
                            onClick={() => { setFriendId(person.other_id); setPreview(false) }}
                          >
                            Comparar
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="yr-muted-empty">
                      Buscá amigos arriba para comparar provincias, kilómetros y postales de {year}.
                    </p>
                  )}
                </section>
              )}
            </div>
          </div>
        </>
      )}

      <RuteaWrappedModal
        open={wrappedOpen}
        onClose={() => setWrappedOpen(false)}
        year={year}
        summary={analytics}
        traveler={traveler}
        passportCode={passportCode}
      />
    </section>
  )
}
