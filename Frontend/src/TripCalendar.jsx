import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react'
import { api } from './services/api'
import { holidaysForYear } from './utils/costa-rica-holidays'
import './TripCalendar.css'

const iso = (date) => date.toISOString().slice(0, 10)
const fromISO = (value) => new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`)
const addDays = (date, amount) => { const next = new Date(date); next.setUTCDate(next.getUTCDate() + amount); return next }
const mondayIndex = (date) => (date.getUTCDay() + 6) % 7
const weekdayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

export default function TripCalendar({ token, trip, places, onUpdated }) {
  const start = fromISO(trip.start_date)
  const end = fromISO(trip.end_date)
  const [selected, setSelected] = useState(iso(start))
  const [month, setMonth] = useState(() => new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)))
  const [mode, setMode] = useState('month')
  const [placeSlug, setPlaceSlug] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [exporting, setExporting] = useState(false)
  const holidays = useMemo(() => holidaysForYear(month.getUTCFullYear()), [month])
  const selectedDate = useMemo(() => fromISO(selected), [selected])
  const selectedDay = Math.floor((selectedDate - start) / 86400000) + 1
  const inTrip = selectedDate >= start && selectedDate <= end
  const holiday = holidays[selected]
  const dayStops = trip.stops.filter((stop) => Number(stop.day_number) === selectedDay)

  const visibleDates = useMemo(() => {
    if (mode === 'week') {
      const first = addDays(selectedDate, -mondayIndex(selectedDate))
      return Array.from({ length: 7 }, (_, index) => addDays(first, index))
    }
    const firstDay = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1))
    const gridStart = addDays(firstDay, -mondayIndex(firstDay))
    return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index))
  }, [mode, month, selectedDate])

  function shiftPeriod(direction) {
    if (mode === 'week') setSelected(iso(addDays(selectedDate, direction * 7)))
    else setMonth((current) => new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + direction, 1)))
  }

  async function addDestination(event) {
    event.preventDefault()
    if (!placeSlug || !inTrip) return
    setBusy(true); setMessage('')
    try {
      const result = await api(`trips/${trip.id}/stops`, {
        token, method: 'POST', body: { placeSlug, dayNumber: selectedDay, notes: holiday?.name ?? null },
      })
      onUpdated(result.trip)
      setPlaceSlug('')
      setMessage('Destino añadido a este día del itinerario.')
    } catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }

  async function exportForGoogleCalendar() {
    setExporting(true); setMessage('')
    try {
      const response = await fetch(`/api/trips/${trip.id}/export.ics`, { headers: { Authorization: `Bearer ${token}` } })
      if (!response.ok) {
        const error = await response.json().catch(() => null)
        throw new Error(error?.error || 'No se pudo exportar el calendario.')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${String(trip.title).replace(/[^a-z0-9-]/gi, '-') || 'viaje-rutea'}.ics`
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url)
      setMessage('Archivo .ics descargado. En Google Calendar, usa Configuración > Importar y exportar para agregarlo.')
    } catch (error) { setMessage(error.message) }
    finally { setExporting(false) }
  }

  return <section className="panel trip-calendar" aria-labelledby="trip-calendar-title">
    <header className="trip-calendar-head">
      <div><p className="eyebrow"><CalendarDays size={16} /> Calendario del viaje</p><h3 id="trip-calendar-title">{month.toLocaleDateString('es-CR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h3></div>
      <div className="place-actions">
        <button className="secondary" aria-label="Periodo anterior" onClick={() => shiftPeriod(-1)}><ChevronLeft size={17} /></button>
        <button className="secondary" onClick={() => setMode((value) => value === 'month' ? 'week' : 'month')}>{mode === 'month' ? 'Semana' : 'Mes'}</button>
        <button className="secondary" aria-label="Periodo siguiente" onClick={() => shiftPeriod(1)}><ChevronRight size={17} /></button>
        <button type="button" className="secondary" onClick={exportForGoogleCalendar} disabled={exporting} aria-label="Descargar el itinerario para Google Calendar"><Download size={15} /> {exporting ? 'Preparando…' : 'Google Calendar (.ics)'}</button>
      </div>
    </header>
    <div className={`trip-calendar-grid ${mode === 'week' ? 'trip-calendar-grid--week' : ''}`} role="grid" aria-label="Calendario de itinerario">
      {weekdayNames.map((name) => <div className="trip-calendar-weekday" key={name}>{name}</div>)}
      {visibleDates.map((date) => {
        const key = iso(date)
        const holidayInfo = holidays[key]
        const dayNum = Math.floor((date - start) / 86400000) + 1
        const stops = trip.stops.filter((stop) => Number(stop.day_number) === dayNum)
        const inMonth = date.getUTCMonth() === month.getUTCMonth()
        return <button key={key} role="gridcell" aria-selected={selected === key}
          className={`trip-calendar-day ${inMonth || mode === 'week' ? '' : 'is-outside'} ${selected === key ? 'is-selected' : ''} ${date >= start && date <= end ? 'is-trip-day' : ''} ${holidayInfo ? `holiday-${holidayInfo.tone}` : ''}`}
          onClick={() => { setSelected(key); setMonth(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))) }}>
          <span className="trip-calendar-date">{date.getUTCDate()}</span>
          {holidayInfo && <span className="trip-calendar-holiday" title={holidayInfo.name}>{holidayInfo.icon} {holidayInfo.name}</span>}
          {stops.slice(0, 2).map((stop) => <span className="trip-calendar-stop" key={stop.id}>{stop.place_name || stop.custom_name}</span>)}
          {stops.length > 2 && <small>+{stops.length - 2} paradas</small>}
        </button>
      })}
    </div>
    <div className={`trip-calendar-banner ${holiday ? `holiday-${holiday.tone}` : ''}`}>
      {holiday ? <><strong>{holiday.icon} {holiday.name}</strong><p>{holiday.suggestion}</p></> : <><strong>{selected}</strong><p>{inTrip ? `Día ${selectedDay} de tu viaje · ${dayStops.length} paradas planificadas.` : 'Esta fecha está fuera del rango del viaje.'}</p></>}
      {dayStops.length > 0 && <ul>{dayStops.map((stop) => <li key={stop.id}>{stop.place_name || stop.custom_name}</li>)}</ul>}
      <form className="trip-calendar-add" onSubmit={addDestination}>
        <label>Añadir destino a {inTrip ? `Día ${selectedDay}` : 'este día'}
          <select value={placeSlug} onChange={(event) => setPlaceSlug(event.target.value)} disabled={!inTrip} required>
            <option value="">Selecciona un lugar</option>{places.slice(0, 500).map((place) => <option key={place.slug} value={place.slug}>{place.name}</option>)}
          </select>
        </label>
        <button className="secondary" disabled={!inTrip || !placeSlug || busy}><Plus size={15} /> Añadir al itinerario</button>
      </form>
      {message && <p role="status">{message}</p>}
    </div>
  </section>
}
