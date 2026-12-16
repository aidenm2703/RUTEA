import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flag,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Ticket,
} from 'lucide-react'
import { api } from './services/api'
import { AnimatedNumber } from './AdminCharts'
import Pagination from './Pagination'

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
  const m = String(monthIndex + 1).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${year}-${m}-${d}`
}

function normalizeDateStr(value) {
  if (!value) return ''
  const s = String(value).trim()
  const match = s.match(/^\d{4}-\d{2}-\d{2}/)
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

export default function AdminCalendar({ token, onCreateEvent, onEditEvent }) {
  const now = useMemo(() => new Date(), [])
  const todayIso = useMemo(() => toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()), [now])

  const [viewYear, setViewYear] = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [selectedIso, setSelectedIso] = useState(todayIso)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [provinceFilter, setProvinceFilter] = useState('')
  const [adminEvents, setAdminEvents] = useState([])
  const [exploreEvents, setExploreEvents] = useState([])
  const [holidays, setHolidays] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [dayPage, setDayPage] = useState(1)
  const [upcomingPage, setUpcomingPage] = useState(1)

  const loadCalendarData = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const [admRes, expRes, holRes] = await Promise.all([
        api('admin/events', { token }).catch(() => []),
        api('explore/events', { token }).catch(() => ({ events: [] })),
        api(`explore/holidays?year=${viewYear}`, { token }).catch(() => ({ holidays: [] })),
      ])
      setAdminEvents(Array.isArray(admRes) ? admRes : [])
      setExploreEvents(Array.isArray(expRes?.events) ? expRes.events : [])
      const apiHolidays = Array.isArray(holRes?.holidays) && holRes.holidays.length > 0
        ? holRes.holidays
        : fallbackCrHolidays(viewYear)
      setHolidays(apiHolidays)
    } catch (err) {
      setError(err.message || 'No se pudo cargar el calendario de eventos.')
    } finally {
      setLoading(false)
    }
  }, [token, viewYear])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadCalendarData() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadCalendarData])

  // Merge and normalize all events + holidays
  const allEntries = useMemo(() => {
    const map = new Map()

    for (const ev of adminEvents) {
      const start = normalizeDateStr(ev.start_date)
      if (!start) continue
      const end = normalizeDateStr(ev.end_date) || start
      const key = ev.slug || `${String(ev.title || '').toLowerCase()}::${start}`
      map.set(key, {
        id: `adm-${ev.slug || key}`,
        slug: ev.slug,
        title: ev.title || 'Evento cultural',
        category: ev.category || 'culture',
        province_slug: ev.province_slug || '',
        venue: ev.venue || 'Costa Rica',
        description: ev.description || '',
        start_date: start,
        end_date: end >= start ? end : start,
        is_free: Boolean(ev.is_free),
        price_notes: ev.price_notes || '',
        source_name: ev.source_name || 'RUTEA Admin',
        source_url: ev.source_url || '',
        editable: true,
        raw: ev,
      })
    }

    for (const ev of exploreEvents) {
      const start = normalizeDateStr(ev.startDate || ev.start_date)
      if (!start) continue
      const end = normalizeDateStr(ev.endDate || ev.end_date) || start
      const key = ev.slug || `${String(ev.title || '').toLowerCase()}::${start}`
      if (map.has(key)) continue
      map.set(key, {
        id: `exp-${ev.id || key}`,
        slug: ev.slug || '',
        title: ev.title || 'Evento en Costa Rica',
        category: ev.category || 'culture',
        province_slug: ev.provinceSlug || ev.province_slug || '',
        venue: ev.venue || ev.province || 'Costa Rica',
        description: ev.description || '',
        start_date: start,
        end_date: end >= start ? end : start,
        is_free: Boolean(ev.isFree ?? ev.is_free),
        price_notes: ev.priceNotes || ev.price_notes || '',
        source_name: ev.sourceName || ev.source_name || 'Agenda CR',
        source_url: ev.sourceUrl || ev.source_url || '',
        editable: false,
        raw: ev,
      })
    }

    for (const h of holidays) {
      const date = normalizeDateStr(h.date)
      if (!date) continue
      const title = h.localName || h.name || 'Feriado nacional'
      const key = `holiday::${date}::${title.toLowerCase()}`
      map.set(key, {
        id: key,
        slug: '',
        title,
        category: 'holiday',
        province_slug: '',
        venue: 'Todo Costa Rica',
        description: 'Feriado oficial de la República de Costa Rica.',
        start_date: date,
        end_date: date,
        is_free: true,
        price_notes: 'Feriado nacional',
        source_name: 'Calendario Oficial CR',
        source_url: 'https://date.nager.at/',
        editable: false,
        raw: h,
      })
    }

    return Array.from(map.values()).sort((a, b) => a.start_date.localeCompare(b.start_date))
  }, [adminEvents, exploreEvents, holidays])

  const filteredEntries = useMemo(() => (
    allEntries.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (provinceFilter && item.category !== 'holiday' && item.province_slug !== provinceFilter) return false
      return true
    })
  ), [allEntries, categoryFilter, provinceFilter])

  // Map YYYY-MM-DD -> entries active on that day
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

  // Build 42-cell (6-week) calendar grid starting Monday
  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1)
    const startOffset = (firstOfMonth.getDay() + 6) % 7 // Mon=0 .. Sun=6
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
    const holidayCount = inMonth.filter((e) => e.category === 'holiday').length
    const culturalCount = inMonth.filter((e) => e.category !== 'holiday').length
    const freeCount = inMonth.filter((e) => e.category !== 'holiday' && e.is_free).length
    return { total: inMonth.length, holidayCount, culturalCount, freeCount }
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
    <div className="adm-stack adm-cal-root">
      <div className="adm-sec-head">
        <div>
          <span className="adm-eyebrow">Agenda Nacional · Costa Rica</span>
          <div className="adm-sec-title-row">
            <h2>Calendario de eventos en Costa Rica</h2>
            <span className="adm-pill is-mint">{MONTHS_ES[viewMonth]} {viewYear}</span>
          </div>
          <p>
            Visualizá feriados nacionales, festivales, ferias y agenda cultural en un solo tablero mensual.
          </p>
        </div>
        <div className="adm-cal-head-actions">
          <button type="button" className="adm-btn-outline" onClick={() => void loadCalendarData()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'adm-spin' : ''} aria-hidden="true" />
            <span>Sincronizar</span>
          </button>
          <button
            type="button"
            className="adm-btn-primary"
            onClick={() => onCreateEvent?.(selectedIso)}
          >
            <Plus size={15} aria-hidden="true" /> Nuevo evento
          </button>
        </div>
      </div>

      {error && <p className="adm-toast is-error" role="alert">{error}</p>}

      {/* Resumen numérico animado del mes */}
      <div className="adm-kpi-grid adm-kpi-grid--four">
        {[
          { label: 'Actividades este mes', value: monthStats.total, icon: CalendarDays, tone: 'mint', badge: MONTHS_ES[viewMonth] },
          { label: 'Eventos culturales', value: monthStats.culturalCount, icon: Sparkles, tone: 'sky', badge: 'Agenda CR' },
          { label: 'Feriados oficiales', value: monthStats.holidayCount, icon: Flag, tone: 'lime', badge: 'Costa Rica' },
          { label: 'Entrada gratuita', value: monthStats.freeCount, icon: Ticket, tone: 'mint', badge: 'Público' },
        ].map(({ label, value, icon: Icon, tone, badge }, idx) => (
          <article key={label} className={`adm-kpi-card is-${tone}`} style={{ '--card-delay': `${idx * 55}ms` }}>
            <div className="adm-kpi-top">
              <span className={`adm-kpi-icon is-${tone}`} aria-hidden="true">
                <Icon size={17} />
              </span>
              <span className={`adm-kpi-pill is-${tone}`}>{badge}</span>
            </div>
            <div className="adm-kpi-metric">
              <strong className="adm-kpi-value"><AnimatedNumber value={value} /></strong>
              <span className="adm-kpi-label">{label}</span>
            </div>
          </article>
        ))}
      </div>

      {/* Filtros de categoría y provincia */}
      <div className="adm-card adm-cal-toolbar">
        <div className="adm-cal-pills" role="group" aria-label="Filtrar por categoría">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`adm-cal-pill${categoryFilter === opt.id ? ' is-active' : ''}`}
              onClick={() => { setCategoryFilter(opt.id); setDayPage(1); setUpcomingPage(1) }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="adm-cal-province-select">
          <MapPin size={14} aria-hidden="true" />
          <select
            value={provinceFilter}
            onChange={(e) => { setProvinceFilter(e.target.value); setDayPage(1); setUpcomingPage(1) }}
            aria-label="Filtrar por provincia"
          >
            {PROVINCES.map((p) => (
              <option key={p.slug || 'all'} value={p.slug}>{p.label}</option>
            ))}
          </select>
        </label>
      </div>

      {/* Grilla del calendario + Inspector lateral */}
      <div className="adm-cal-layout">
        <section className="adm-card adm-cal-board" aria-label={`Calendario de ${MONTHS_ES[viewMonth]} ${viewYear}`}>
          <header className="adm-cal-board-head">
            <div className="adm-cal-month-nav">
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Mes anterior"
                onClick={() => stepMonth(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <h3>{MONTHS_ES[viewMonth]} <span>{viewYear}</span></h3>
              <button
                type="button"
                className="adm-icon-btn"
                aria-label="Mes siguiente"
                onClick={() => stepMonth(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <button
              type="button"
              className="adm-btn-outline adm-btn-sm"
              onClick={() => jumpToDate(todayIso)}
            >
              Hoy
            </button>
          </header>

          <div className="adm-cal-weekdays" aria-hidden="true">
            {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
          </div>

          <div className="adm-cal-grid" key={`${viewYear}-${viewMonth}`}>
            {calendarCells.map((cell) => {
              const isSelected = cell.iso === selectedIso
              const visibleEvents = cell.items.slice(0, 2)
              const extraCount = Math.max(0, cell.items.length - 2)
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={[
                    'adm-cal-cell',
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
                  <span className="adm-cal-day-num">{cell.dayNum}</span>
                  <div className="adm-cal-cell-events">
                    {visibleEvents.map((ev) => {
                      const meta = CATEGORY_META[ev.category] || CATEGORY_META.culture
                      return (
                        <span
                          key={ev.id}
                          className={`adm-cal-chip is-${meta.tone}`}
                          title={ev.title}
                        >
                          {ev.title}
                        </span>
                      )
                    })}
                    {extraCount > 0 && (
                      <span className="adm-cal-more">+{extraCount} más</span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Inspector del día + Próximos eventos */}
        <aside className="adm-cal-inspector">
          <div className="adm-card adm-cal-day-panel">
            <div className="adm-cal-day-head">
              <div>
                <span className="adm-eyebrow">Día seleccionado</span>
                <h3>{formatLongDate(selectedIso)}</h3>
              </div>
              <button
                type="button"
                className="adm-btn-outline adm-btn-sm"
                onClick={() => onCreateEvent?.(selectedIso)}
              >
                <Plus size={13} /> Agregar
              </button>
            </div>

            {selectedDayItems.length === 0 ? (
              <div className="adm-cal-empty-day">
                <CalendarDays size={20} aria-hidden="true" />
                <p>No hay eventos registrados para esta fecha.</p>
                <button
                  type="button"
                  className="adm-btn-mint"
                  onClick={() => onCreateEvent?.(selectedIso)}
                >
                  <Plus size={14} /> Programar evento este día
                </button>
              </div>
            ) : (
              <>
                <ul className="adm-cal-agenda-list">
                  {pagedDayItems.map((ev) => {
                    const meta = CATEGORY_META[ev.category] || CATEGORY_META.culture
                    return (
                      <li key={ev.id} className={`adm-cal-agenda-item is-${meta.tone}`}>
                        <div className="adm-cal-agenda-top">
                          <span className={`adm-cal-tag is-${meta.tone}`}>{meta.label}</span>
                          {ev.is_free && <span className="adm-pill is-mint">Gratis</span>}
                        </div>
                        <h4>{ev.title}</h4>
                        <p className="adm-cal-agenda-meta">
                          <MapPin size={12} aria-hidden="true" />
                          <span>{ev.venue}{ev.province_slug ? ` · ${ev.province_slug}` : ''}</span>
                        </p>
                        {ev.description && (
                          <p className="adm-cal-agenda-desc">{ev.description}</p>
                        )}
                        <div className="adm-cal-agenda-actions">
                          <small>{ev.source_name}</small>
                          <div className="adm-cal-agenda-btns">
                            {ev.editable && (
                              <button
                                type="button"
                                className="adm-btn-outline adm-btn-sm"
                                onClick={() => onEditEvent?.(ev.raw)}
                              >
                                <Pencil size={12} /> Editar
                              </button>
                            )}
                            {ev.source_url && (
                              <a
                                href={ev.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="adm-cal-ext-link"
                              >
                                Fuente <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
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

          <div className="adm-card adm-cal-upcoming">
            <div className="adm-cal-day-head">
              <div>
                <span className="adm-eyebrow">Próximos en Costa Rica</span>
                <h3>Agenda cercana</h3>
              </div>
              <span className="adm-stat-chip">{upcomingItems.length}</span>
            </div>

            {upcomingItems.length === 0 ? (
              <p className="adm-chart-empty">No hay próximos eventos con estos filtros.</p>
            ) : (
              <>
                <ul className="adm-cal-upcoming-list">
                  {pagedUpcomingItems.map((ev) => {
                    const meta = CATEGORY_META[ev.category] || CATEGORY_META.culture
                    return (
                      <li key={ev.id}>
                        <button
                          type="button"
                          className="adm-cal-upcoming-btn"
                          onClick={() => { jumpToDate(ev.start_date); setDayPage(1) }}
                        >
                          <span className={`adm-cal-dot is-${meta.tone}`} aria-hidden="true" />
                          <div className="adm-cal-upcoming-copy">
                            <strong>{ev.title}</strong>
                            <small>{ev.start_date} · {ev.venue}</small>
                          </div>
                          <span className="adm-cal-countdown">
                            {countdownLabel(ev.start_date, todayIso)}
                          </span>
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
        </aside>
      </div>
    </div>
  )
}
