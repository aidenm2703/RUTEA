import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flag,
  MapPin,
  RefreshCw,
  Sparkles,
  Ticket,
} from 'lucide-react'
import { api } from './services/api'
import Pagination from './Pagination'
import './TravelerCalendar.css'

const DAY_EVENTS_PAGE_SIZE = 4
const UPCOMING_PAGE_SIZE = 5

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const CATEGORY_META = {
  holiday: { label: 'Feriado CR', tone: 'amber' },
  culture: { label: 'Cultura', tone: 'sky' },
  concert: { label: 'Concierto', tone: 'indigo' },
  festival: { label: 'Festival', tone: 'purple' },
  fair: { label: 'Feria', tone: 'rose' },
  exhibition: { label: 'Exposición', tone: 'teal' },
  family: { label: 'Familiar', tone: 'emerald' },
  nature: { label: 'Naturaleza', tone: 'emerald' },
  community: { label: 'Comunidad', tone: 'sky' },
}

const FILTER_OPTIONS = [
  { id: 'all', label: 'Todos' },
  { id: 'holiday', label: 'Feriados CR' },
  { id: 'culture', label: 'Cultura' },
  { id: 'festival', label: 'Festivales' },
  { id: 'concert', label: 'Conciertos' },
  { id: 'fair', label: 'Ferias' },
  { id: 'family', label: 'Familiar' },
  { id: 'nature', label: 'Naturaleza' },
]

const PROVINCES = [
  { slug: '', label: 'Todas las provincias' },
  { slug: 'san-jose', label: 'San José' },
  { slug: 'alajuela', label: 'Alajuela' },
  { slug: 'cartago', label: 'Cartago' },
  { slug: 'heredia', label: 'Heredia' },
  { slug: 'guanacaste', label: 'Guanacaste' },
  { slug: 'puntarenas', label: 'Puntarenas' },
  { slug: 'limon', label: 'Limón' },
]

function fallbackCrHolidays(year) {
  return [
    { date: `${year}-01-01`, localName: 'Año Nuevo' },
    { date: `${year}-04-11`, localName: 'Día de Juan Santamaría' },
    { date: `${year}-05-01`, localName: 'Día Internacional del Trabajo' },
    { date: `${year}-07-25`, localName: 'Anexión del Partido de Nicoya' },
    { date: `${year}-08-02`, localName: 'Día de la Virgen de los Ángeles' },
    { date: `${year}-08-15`, localName: 'Día de la Madre' },
    { date: `${year}-08-31`, localName: 'Día de la Persona Negra y la Cultura Afrocostarricense' },
    { date: `${year}-09-15`, localName: 'Día de la Independencia' },
    { date: `${year}-12-01`, localName: 'Día de la Abolición del Ejército' },
    { date: `${year}-12-25`, localName: 'Navidad' },
  ]
}

function toIsoDate(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function normalizeDateStr(value) {
  if (!value) return ''
  const match = String(value).trim().match(/^\d{4}-\d{2}-\d{2}/)
  return match ? match[0] : ''
}

function daysBetween(startIso, endIso) {
  const a = new Date(`${startIso}T12:00:00`)
  const b = new Date(`${endIso}T12:00:00`)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0
  return Math.round((b - a) / 86400000)
}

function formatLongDate(iso) {
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  const txt = d.toLocaleDateString('es-CR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}

function countdownLabel(iso, todayIso) {
  const diff = daysBetween(todayIso, iso)
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Mañana'
  if (diff < 0) return `Hace ${Math.abs(diff)} d`
  return `En ${diff} días`
}

function googleCalendarUrl(ev) {
  const start = ev.start_date.replaceAll('-', '')
  const endObj = new Date(`${ev.end_date}T12:00:00`)
  endObj.setDate(endObj.getDate() + 1)
  const end = toIsoDate(endObj.getFullYear(), endObj.getMonth(), endObj.getDate()).replaceAll('-', '')
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${ev.title} · Costa Rica`,
    dates: `${start}/${end}`,
    details: `${ev.description || 'Evento en Costa Rica descubierto en RUTEA.'}${ev.source_url ? `\nFuente: ${ev.source_url}` : ''}`,
    location: `${ev.venue || 'Costa Rica'}, Costa Rica`,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export default function TravelerCalendar({ token }) {
  const now = useMemo(() => new Date(), [])
  const todayIso = useMemo(() => toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()), [now])

  const [viewYear, setViewYear] = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [selectedIso, setSelectedIso] = useState(todayIso)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [provinceFilter, setProvinceFilter] = useState('')
  const [exploreEvents, setExploreEvents] = useState([])
  const [holidays, setHolidays] = useState([])
  const [loading, setLoading] = useState(false)
  const [dayPage, setDayPage] = useState(1)
  const [upcomingPage, setUpcomingPage] = useState(1)

  const loadCalendarData = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const [expRes, holRes] = await Promise.all([
        api('explore/events', { token }).catch(() => ({ events: [] })),
        api(`explore/holidays?year=${viewYear}`, { token }).catch(() => ({ holidays: [] })),
      ])
      setExploreEvents(Array.isArray(expRes?.events) ? expRes.events : [])
      const apiHolidays = Array.isArray(holRes?.holidays) && holRes.holidays.length > 0
        ? holRes.holidays
        : fallbackCrHolidays(viewYear)
      setHolidays(apiHolidays)
    } finally {
      setLoading(false)
    }
  }, [token, viewYear])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadCalendarData() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadCalendarData])

  const allEntries = useMemo(() => {
    const map = new Map()
    for (const ev of exploreEvents) {
      const start = normalizeDateStr(ev.startDate || ev.start_date)
      if (!start) continue
      const end = normalizeDateStr(ev.endDate || ev.end_date) || start
      const key = ev.slug || `${String(ev.title || '').toLowerCase()}::${start}`
      if (map.has(key)) continue
      map.set(key, {
        id: `exp-${ev.id || key}`,
        title: ev.title || 'Evento en Costa Rica',
        category: ev.category || 'culture',
        province_slug: ev.provinceSlug || ev.province_slug || '',
        venue: ev.venue || ev.province || 'Costa Rica',
        description: ev.description || '',
        start_date: start,
        end_date: end >= start ? end : start,
        is_free: Boolean(ev.isFree ?? ev.is_free),
        source_name: ev.sourceName || ev.source_name || 'Agenda CR',
        source_url: ev.sourceUrl || ev.source_url || '',
      })
    }

    for (const h of holidays) {
      const date = normalizeDateStr(h.date)
      if (!date) continue
      const title = h.localName || h.name || 'Feriado nacional'
      const key = `holiday::${date}::${title.toLowerCase()}`
      map.set(key, {
        id: key,
        title,
        category: 'holiday',
        province_slug: '',
        venue: 'Todo Costa Rica',
        description: 'Feriado oficial de la República de Costa Rica — ideal para planear una escapada.',
        start_date: date,
        end_date: date,
        is_free: true,
        source_name: 'Calendario Oficial CR',
        source_url: 'https://date.nager.at/',
      })
    }

    return Array.from(map.values()).sort((a, b) => a.start_date.localeCompare(b.start_date))
  }, [exploreEvents, holidays])

  const filteredEntries = useMemo(() => (
    allEntries.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (provinceFilter && item.category !== 'holiday' && item.province_slug !== provinceFilter) return false
      return true
    })
  ), [allEntries, categoryFilter, provinceFilter])

  const entriesByDate = useMemo(() => {
    const byDay = new Map()
    const push = (iso, item) => {
      const arr = byDay.get(iso)
      if (arr) arr.push(item)
      else byDay.set(iso, [item])
    }

    for (const item of filteredEntries) {
      const span = Math.min(14, Math.max(0, daysBetween(item.start_date, item.end_date)))
      const startDateObj = new Date(`${item.start_date}T12:00:00`)
      if (Number.isNaN(startDateObj.getTime())) continue
      for (let i = 0; i <= span; i += 1) {
        const d = new Date(startDateObj)
        d.setDate(startDateObj.getDate() + i)
        push(toIsoDate(d.getFullYear(), d.getMonth(), d.getDate()), item)
      }
    }
    return byDay
  }, [filteredEntries])

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1)
    const startOffset = (firstOfMonth.getDay() + 6) % 7
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const daysInPrev = new Date(viewYear, viewMonth, 0).getDate()
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35

    const cells = []
    for (let idx = 0; idx < totalCells; idx += 1) {
      let y = viewYear
      let m = viewMonth
      let dayNum = idx - startOffset + 1
      let outside = false

      if (dayNum < 1) {
        outside = true
        m = viewMonth - 1
        if (m < 0) { m = 11; y -= 1 }
        dayNum = daysInPrev + dayNum
      } else if (dayNum > daysInMonth) {
        outside = true
        m = viewMonth + 1
        if (m > 11) { m = 0; y += 1 }
        dayNum -= daysInMonth
      }

      const iso = toIsoDate(y, m, dayNum)
      cells.push({
        iso,
        dayNum,
        outside,
        isToday: iso === todayIso,
        items: entriesByDate.get(iso) ?? [],
      })
    }
    return cells
  }, [viewYear, viewMonth, todayIso, entriesByDate])

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`
  const monthStats = useMemo(() => {
    const inMonth = filteredEntries.filter(
      (e) => e.start_date.startsWith(monthPrefix) || e.end_date.startsWith(monthPrefix),
    )
    return {
      total: inMonth.length,
      cultural: inMonth.filter((e) => e.category !== 'holiday').length,
      holidays: inMonth.filter((e) => e.category === 'holiday').length,
      free: inMonth.filter((e) => e.category !== 'holiday' && e.is_free).length,
    }
  }, [filteredEntries, monthPrefix])

  const selectedDayItems = useMemo(
    () => entriesByDate.get(selectedIso) ?? [],
    [entriesByDate, selectedIso],
  )

  const safeDayPage = Math.min(Math.max(1, dayPage), Math.max(1, Math.ceil(selectedDayItems.length / DAY_EVENTS_PAGE_SIZE)))
  const pagedDayItems = useMemo(() => {
    const start = (safeDayPage - 1) * DAY_EVENTS_PAGE_SIZE
    return selectedDayItems.slice(start, start + DAY_EVENTS_PAGE_SIZE)
  }, [selectedDayItems, safeDayPage])

  const upcomingItems = useMemo(
    () => filteredEntries.filter((e) => e.end_date >= todayIso),
    [filteredEntries, todayIso],
  )

  const safeUpcomingPage = Math.min(Math.max(1, upcomingPage), Math.max(1, Math.ceil(upcomingItems.length / UPCOMING_PAGE_SIZE)))
  const pagedUpcomingItems = useMemo(() => {
    const start = (safeUpcomingPage - 1) * UPCOMING_PAGE_SIZE
    return upcomingItems.slice(start, start + UPCOMING_PAGE_SIZE)
  }, [upcomingItems, safeUpcomingPage])

  function stepMonth(delta) {
    let nextM = viewMonth + delta
    let nextY = viewYear
    if (nextM < 0) { nextM = 11; nextY -= 1 }
    if (nextM > 11) { nextM = 0; nextY += 1 }
    setViewMonth(nextM)
    setViewYear(nextY)
  }

  function jumpToDate(iso) {
    const d = new Date(`${iso}T12:00:00`)
    if (Number.isNaN(d.getTime())) return
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
    setSelectedIso(iso)
  }

  return (
    <section className="tcal-root" aria-label="Calendario viajero de Costa Rica">
      <header className="tcal-header">
        <div>
          <span className="tcal-eyebrow">Agenda viajera · Costa Rica</span>
          <h3>Qué pasa en Costa Rica en {MONTHS_ES[viewMonth]} {viewYear}</h3>
          <p>Descubrí feriados nacionales, festivales, conciertos y ferias para planear tus próximas rutas.</p>
        </div>
        <button
          type="button"
          className="tcal-sync-btn"
          onClick={() => void loadCalendarData()}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'tcal-spin' : ''} aria-hidden="true" />
          <span>Actualizar</span>
        </button>
      </header>

      {/* Mini resumen del mes */}
      <div className="tcal-stats-strip">
        <div className="tcal-stat">
          <CalendarDays size={15} aria-hidden="true" />
          <strong>{monthStats.total}</strong>
          <span>en {MONTHS_ES[viewMonth]}</span>
        </div>
        <div className="tcal-stat">
          <Sparkles size={15} aria-hidden="true" />
          <strong>{monthStats.cultural}</strong>
          <span>eventos</span>
        </div>
        <div className="tcal-stat">
          <Flag size={15} aria-hidden="true" />
          <strong>{monthStats.holidays}</strong>
          <span>feriados CR</span>
        </div>
        <div className="tcal-stat">
          <Ticket size={15} aria-hidden="true" />
          <strong>{monthStats.free}</strong>
          <span>gratuitos</span>
        </div>
      </div>

      {/* Filtros de categoría + provincia */}
      <div className="tcal-toolbar">
        <div className="tcal-pills" role="group" aria-label="Filtrar eventos por categoría">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`tcal-pill${categoryFilter === opt.id ? ' is-active' : ''}`}
              onClick={() => { setCategoryFilter(opt.id); setDayPage(1); setUpcomingPage(1) }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="tcal-province">
          <MapPin size={14} aria-hidden="true" />
          <select
            value={provinceFilter}
            onChange={(e) => { setProvinceFilter(e.target.value); setDayPage(1); setUpcomingPage(1) }}
            aria-label="Filtrar eventos por provincia"
          >
            {PROVINCES.map((p) => (
              <option key={p.slug || 'all'} value={p.slug}>{p.label}</option>
            ))}
          </select>
        </label>
      </div>

      {/* Grilla mensual */}
      <div className="tcal-board">
        <div className="tcal-board-head">
          <div className="tcal-month-nav">
            <button type="button" className="tcal-nav-btn" aria-label="Mes anterior" onClick={() => stepMonth(-1)}>
              <ChevronLeft size={16} />
            </button>
            <h4>{MONTHS_ES[viewMonth]} <span>{viewYear}</span></h4>
            <button type="button" className="tcal-nav-btn" aria-label="Mes siguiente" onClick={() => stepMonth(1)}>
              <ChevronRight size={16} />
            </button>
          </div>
          <button type="button" className="tcal-today-btn" onClick={() => jumpToDate(todayIso)}>
            Hoy
          </button>
        </div>

        <div className="tcal-weekdays" aria-hidden="true">
          {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
        </div>

        <div className="tcal-grid" key={`${viewYear}-${viewMonth}`}>
          {calendarCells.map((cell) => {
            const isSelected = cell.iso === selectedIso
            const visibleEvents = cell.items.slice(0, 2)
            const extraCount = Math.max(0, cell.items.length - 2)
            return (
              <button
                key={cell.iso}
                type="button"
                className={[
                  'tcal-cell',
                  cell.outside ? 'is-outside' : '',
                  cell.isToday ? 'is-today' : '',
                  isSelected ? 'is-selected' : '',
                  cell.items.length > 0 ? 'has-events' : '',
                ].filter(Boolean).join(' ')}
                onClick={() => {
                  setSelectedIso(cell.iso)
                  setDayPage(1)
                  if (cell.outside) jumpToDate(cell.iso)
                }}
              >
                <span className="tcal-day-num">{cell.dayNum}</span>
                <div className="tcal-cell-events">
                  {visibleEvents.map((ev) => {
                    const meta = CATEGORY_META[ev.category] || CATEGORY_META.culture
                    return (
                      <span key={ev.id} className={`tcal-chip is-${meta.tone}`} title={ev.title}>
                        {ev.title}
                      </span>
                    )
                  })}
                  {extraCount > 0 && <span className="tcal-more">+{extraCount}</span>}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Detalle del día + Próximos eventos en Costa Rica */}
      <div className="tcal-lower-grid">
        <div className="tcal-day-card">
          <div className="tcal-card-head">
            <span className="tcal-eyebrow">Día seleccionado</span>
            <h4>{formatLongDate(selectedIso)}</h4>
          </div>

          {selectedDayItems.length === 0 ? (
            <p className="tcal-empty">No hay eventos registrados para esta fecha. Tocá otro día marcado o revisá los próximos eventos.</p>
          ) : (
            <>
              <ul className="tcal-agenda-list">
                {pagedDayItems.map((ev) => {
                  const meta = CATEGORY_META[ev.category] || CATEGORY_META.culture
                  return (
                    <li key={ev.id} className={`tcal-agenda-item is-${meta.tone}`}>
                      <div className="tcal-agenda-top">
                        <span className={`tcal-tag is-${meta.tone}`}>{meta.label}</span>
                        {ev.is_free && <span className="tcal-free-pill">Gratis</span>}
                      </div>
                      <h5>{ev.title}</h5>
                      <p className="tcal-agenda-meta">
                        <MapPin size={12} aria-hidden="true" />
                        <span>{ev.venue}{ev.province_slug ? ` · ${ev.province_slug}` : ''}</span>
                      </p>
                      {ev.description && <p className="tcal-agenda-desc">{ev.description}</p>}
                      <div className="tcal-agenda-foot">
                        <a
                          href={googleCalendarUrl(ev)}
                          target="_blank"
                          rel="noreferrer"
                          className="tcal-gcal-link"
                        >
                          <CalendarPlus size={13} aria-hidden="true" />
                          <span>Guardar en mi calendario</span>
                        </a>
                        {ev.source_url && (
                          <a href={ev.source_url} target="_blank" rel="noreferrer" className="tcal-src-link">
                            Ver fuente <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
              {selectedDayItems.length > DAY_EVENTS_PAGE_SIZE && (
                <Pagination
                  compact
                  currentPage={safeDayPage}
                  totalItems={selectedDayItems.length}
                  pageSize={DAY_EVENTS_PAGE_SIZE}
                  onPageChange={setDayPage}
                  itemLabel="eventos"
                  ariaLabel="Paginación de eventos del día"
                />
              )}
            </>
          )}
        </div>

        <div className="tcal-upcoming-card">
          <div className="tcal-card-head">
            <span className="tcal-eyebrow">Próximas fechas</span>
            <h4>Agenda cercana en Costa Rica</h4>
          </div>

          {upcomingItems.length === 0 ? (
            <p className="tcal-empty">No hay próximos eventos con estos filtros.</p>
          ) : (
            <>
              <ul className="tcal-upcoming-list">
                {pagedUpcomingItems.map((ev) => {
                  const meta = CATEGORY_META[ev.category] || CATEGORY_META.culture
                  return (
                    <li key={ev.id}>
                      <button
                        type="button"
                        className="tcal-upcoming-btn"
                        onClick={() => { jumpToDate(ev.start_date); setDayPage(1) }}
                      >
                        <span className={`tcal-dot is-${meta.tone}`} aria-hidden="true" />
                        <div className="tcal-upcoming-copy">
                          <strong>{ev.title}</strong>
                          <small>{ev.start_date} · {ev.venue}</small>
                        </div>
                        <span className="tcal-countdown">{countdownLabel(ev.start_date, todayIso)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {upcomingItems.length > UPCOMING_PAGE_SIZE && (
                <Pagination
                  compact
                  currentPage={safeUpcomingPage}
                  totalItems={upcomingItems.length}
                  pageSize={UPCOMING_PAGE_SIZE}
                  onPageChange={setUpcomingPage}
                  itemLabel="eventos"
                  ariaLabel="Paginación de próximos eventos"
                />
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
