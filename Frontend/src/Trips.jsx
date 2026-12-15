import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Backpack,
  Calculator,
  Calendar,
  CheckCircle2,
  Compass,
  DollarSign,
  Fuel,
  MapPin,
  Navigation,
  Plus,
  Route as RouteIcon,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react'
import { api } from './services/api'
import RuteaLoader from './RuteaLoader'
import ExchangeRate from './ExchangeRate'
import WeatherCard from './WeatherCard'
import InteractiveMap from './InteractiveMap'
import { catalogPhoto, photos } from './media'
import { triggerDropletBurst } from './utils/burst'
import ProactiveNudge from './ProactiveNudge'
import AgentCard from './AgentCard'

const currencyCrc = new Intl.NumberFormat('es-CR', {
  style: 'currency',
  currency: 'CRC',
  maximumFractionDigits: 0,
})

const currencyUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
})

const TRANSPORT_LABELS = {
  car: 'Vehículo propio / rentado',
  bus: 'Autobús público',
  shuttle: 'Transporte turístico',
  walk: 'Caminata / sendero',
  mixed: 'Transporte mixto',
}

const EXPENSE_CATEGORIES = {
  transport: 'Transporte',
  fuel: 'Combustible',
  food: 'Alimentación',
  lodging: 'Hospedaje',
  tickets: 'Entradas',
  other: 'Otros',
}

function formatDate(value) {
  if (!value) return 'Sin fecha'
  return String(value).slice(0, 10)
}

export default function Trips({ token, provinces = [], cantons = [], places = [], onVisitCatalog }) {
  const [trips, setTrips] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [fuelData, setFuelData] = useState(null)
  const [loadingList, setLoadingList] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [status, setStatus] = useState('')
  const [statusError, setStatusError] = useState(false)
  const [calendarState, setCalendarState] = useState({ enabled: false, connected: false })
  const [calendarBusy, setCalendarBusy] = useState(false)

  const [showCreate, setShowCreate] = useState(false)
  const [showComparator, setShowComparator] = useState(false)

  // Nuevo viaje
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const [newTrip, setNewTrip] = useState({
    title: '',
    provinceSlug: '',
    cantonCode: '',
    startDate: todayIso,
    endDate: todayIso,
    transportMode: 'car',
    budgetCrc: '',
    travelersCount: 2,
  })

  // Comparador de ruta y costos
  const mappablePlaces = useMemo(
    () => places.filter((p) => p.latitude != null && p.longitude != null),
    [places],
  )
  const [calcForm, setCalcForm] = useState({
    fromSlug: '',
    toSlug: '',
    profile: 'driving-car',
    fuelProduct: 'SUPER',
    litersPer100Km: '8.5',
    entranceFeesCrc: '0',
    travelersCount: '2',
  })
  const [estimate, setEstimate] = useState(null)
  const [estimating, setEstimating] = useState(false)

  // Agregar parada
  const [stopForm, setStopForm] = useState({
    placeSlug: '',
    customName: '',
    dayNumber: '1',
    plannedTime: '09:00',
    estimatedCostCrc: '0',
    notes: '',
  })

  // Agregar gasto
  const [expenseForm, setExpenseForm] = useState({
    description: '',
    category: 'food',
    amount: '',
    currency: 'CRC',
    paidBy: 'Yo',
    splitBetween: '2',
    isEstimate: false,
  })

  // Agregar artículo de equipaje
  const [packingLabel, setPackingLabel] = useState('')

  const notify = (msg, isErr = false) => {
    setStatus(msg)
    setStatusError(isErr)
  }

  useEffect(() => {
    if (!token) return undefined
    let cancelled = false
    let notificationTimer
    api('google-calendar/status', { token }).then((result) => {
      if (!cancelled) setCalendarState(result)
    }).catch(() => {
      if (!cancelled) setCalendarState({ enabled: false, connected: false })
    })
    const result = new URLSearchParams(window.location.search).get('calendar')
    if (result) {
      const messages = {
        connected: 'Google Calendar conectado. Tus itinerarios futuros se están sincronizando.',
        partial: 'Google Calendar conectado; algunos itinerarios no pudieron sincronizarse.',
        denied: 'No se concedió permiso para Google Calendar.',
        error: 'No se pudo conectar Google Calendar. Revisa la configuración e intenta de nuevo.',
      }
      if (messages[result]) notificationTimer = window.setTimeout(() => {
        if (!cancelled) notify(messages[result], ['denied', 'error'].includes(result))
      }, 0)
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
    }
    return () => { cancelled = true; window.clearTimeout(notificationTimer) }
  }, [token])

  async function connectGoogleCalendar() {
    setCalendarBusy(true)
    try {
      const { url } = await api('google-calendar/connect', { token, method: 'POST', body: {} })
      window.location.assign(url)
    } catch (error) {
      notify(error.message || 'No se pudo iniciar la conexión con Google Calendar.', true)
      setCalendarBusy(false)
    }
  }

  async function disconnectGoogleCalendar() {
    setCalendarBusy(true)
    try {
      await api('google-calendar/connection', { token, method: 'DELETE' })
      setCalendarState((current) => ({ ...current, connected: false }))
      notify('Google Calendar desconectado. Se quitaron los eventos sincronizados por RUTEA.')
    } catch (error) {
      notify(error.message || 'No se pudo desconectar Google Calendar.', true)
    } finally {
      setCalendarBusy(false)
    }
  }

  const loadTrips = useCallback(async (preferredId = '') => {
    if (!token) return
    setLoadingList(true)
    try {
      const data = await api('trips', { token })
      const list = data?.trips ?? []
      setTrips(list)
      setSelectedId((prev) => {
        if (preferredId && list.some((t) => t.id === preferredId)) return preferredId
        if (prev && list.some((t) => t.id === prev)) return prev
        return list[0]?.id ?? ''
      })
    } catch (err) {
      notify(err.message || 'No se pudieron cargar tus viajes.', true)
    } finally {
      setLoadingList(false)
    }
  }, [token])

  const loadDetail = useCallback(async (tripId) => {
    if (!token || !tripId) {
      setDetail(null)
      return
    }
    setLoadingDetail(true)
    try {
      const data = await api(`trips/${tripId}`, { token })
      setDetail(data)
      if (data?.fuel) setFuelData(data.fuel)
    } catch (err) {
      notify(err.message || 'No se pudo cargar el detalle del viaje.', true)
    } finally {
      setLoadingDetail(false)
    }
  }, [token])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    api('trips', { token })
      .then((data) => {
        if (cancelled) return
        const list = data?.trips ?? []
        setTrips(list)
        setSelectedId((prev) => (prev && list.some((t) => t.id === prev) ? prev : (list[0]?.id ?? '')))
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'No se pudieron cargar tus viajes.', true)
      })
    api('trips/fuel-prices', { token })
      .then((res) => { if (!cancelled && res?.fuel) setFuelData(res.fuel) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [token])

  useEffect(() => {
    if (!token || !selectedId) return
    let cancelled = false
    api(`trips/${selectedId}`, { token })
      .then((data) => {
        if (cancelled) return
        setDetail(data)
        if (data?.fuel) setFuelData(data.fuel)
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'No se pudo cargar el detalle del viaje.', true)
      })
    return () => { cancelled = true }
  }, [token, selectedId])

  const cantonsForProvince = useMemo(() => {
    if (!newTrip.provinceSlug) return cantons
    return cantons.filter((c) => c.province_slug === newTrip.provinceSlug)
  }, [cantons, newTrip.provinceSlug])

  async function handleCreateTrip(event) {
    event.preventDefault()
    if (!token) return
    const submitBtn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      const created = await api('trips', {
        method: 'POST',
        token,
        body: {
          title: newTrip.title,
          provinceSlug: newTrip.provinceSlug || null,
          cantonCode: newTrip.cantonCode ? Number(newTrip.cantonCode) : null,
          startDate: newTrip.startDate,
          endDate: newTrip.endDate,
          transportMode: newTrip.transportMode,
          budgetCrc: newTrip.budgetCrc ? Number(newTrip.budgetCrc) : null,
          travelersCount: Number(newTrip.travelersCount || 1),
        },
      })
      const createdId = created?.trip?.id ?? ''
      triggerDropletBurst(submitBtn, 'nature', { count: 14 })
      notify('Expedición registrada en tu libreta. ¡Empaca lo necesario!')
      setNewTrip((prev) => ({ ...prev, title: '', budgetCrc: '' }))
      setShowCreate(false)
      await loadTrips(createdId)
      if (createdId) await loadDetail(createdId)
    } catch (err) {
      notify(err.message || 'No se pudo crear el viaje.', true)
    }
  }

  async function saveAgentItinerary(draft) {
    if (!token || !draft?.stops?.length) return
    const startDate = todayIso
    const end = new Date(`${startDate}T12:00:00Z`)
    end.setUTCDate(end.getUTCDate() + Math.max(0, Number(draft.days || 1) - 1))
    const endDate = end.toISOString().slice(0, 10)
    try {
      const created = await api('trips', { method: 'POST', token, body: {
        title: String(draft.title || 'Itinerario sugerido').slice(0, 120),
        provinceSlug: draft.provinceSlug || null,
        startDate,
        endDate,
        transportMode: 'car',
        travelersCount: 1,
        interests: [],
        stopSlugs: draft.stops.map((stop) => stop.slug),
      } })
      const id = created?.trip?.id
      notify('Itinerario guardado en Mis viajes. Puedes cambiar las paradas y los días cuando quieras.')
      if (id) {
        await loadTrips(id)
        await loadDetail(id)
      }
    } catch (error) {
      notify(error.message || 'No se pudo guardar el itinerario sugerido.', true)
    }
  }

  async function handleEstimateRoute(event) {
    event.preventDefault()
    if (!token) return
    const from = mappablePlaces.find((p) => p.slug === calcForm.fromSlug)
    const to = mappablePlaces.find((p) => p.slug === calcForm.toSlug)
    if (!from || !to) {
      notify('Selecciona un origen y un destino con coordenadas válidas.', true)
      return
    }
    const submitBtn = event.currentTarget.querySelector('button[type="submit"]')
    setEstimating(true)
    try {
      const res = await api('trips/route-estimate', {
        method: 'POST',
        token,
        body: {
          points: [
            { lat: Number(from.latitude), lon: Number(from.longitude) },
            { lat: Number(to.latitude), lon: Number(to.longitude) },
          ],
          profile: calcForm.profile,
          fuelProduct: calcForm.fuelProduct,
          litersPer100Km: Number(calcForm.litersPer100Km || 0),
          entranceFeesCrc: Number(calcForm.entranceFeesCrc || 0),
          travelersCount: Number(calcForm.travelersCount || 1),
        },
      })
      setEstimate(res)
      if (res?.fuel?.officialPrices?.length) {
        setFuelData({ products: res.fuel.officialPrices, stale: res.fuel.stale })
      }
      triggerDropletBurst(submitBtn, 'compare', { count: 12 })
      notify('Estimación de ruta y combustible calculada con tarifas oficiales RECOPE.')
    } catch (err) {
      notify(err.message || 'No se pudo calcular la ruta.', true)
    } finally {
      setEstimating(false)
    }
  }

  async function handleAddStop(event) {
    event.preventDefault()
    if (!token || !selectedId) return
    const submitBtn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      await api(`trips/${selectedId}/stops`, {
        method: 'POST',
        token,
        body: {
          placeSlug: stopForm.placeSlug || null,
          customName: stopForm.placeSlug ? null : stopForm.customName,
          dayNumber: Number(stopForm.dayNumber || 1),
          plannedTime: stopForm.plannedTime || '09:00',
          estimatedCostCrc: Number(stopForm.estimatedCostCrc || 0),
          costIsEstimate: true,
          notes: stopForm.notes || null,
        },
      })
      triggerDropletBurst(submitBtn, 'stamp', { count: 12 })
      setStopForm({ placeSlug: '', customName: '', dayNumber: stopForm.dayNumber, plannedTime: '09:00', estimatedCostCrc: '0', notes: '' })
      notify('Parada agregada al itinerario.')
      await Promise.all([loadDetail(selectedId), loadTrips(selectedId)])
    } catch (err) {
      notify(err.message || 'No se pudo añadir la parada.', true)
    }
  }

  async function handleToggleVisited(stop, event) {
    if (!token || !selectedId) return
    const nextState = !stop.visited_in_trip
    try {
      await api(`trips/${selectedId}/stops/${stop.id}`, {
        method: 'PATCH',
        token,
        body: { visitedInTrip: nextState },
      })
      if (nextState) triggerDropletBurst(event?.currentTarget, 'stamp', { count: 14 })
      notify(nextState ? 'Parada sellada como visitada (registrada en tu pasaporte si pertenece al catálogo).' : 'Parada marcada como pendiente.')
      await loadDetail(selectedId)
    } catch (err) {
      notify(err.message || 'No se pudo actualizar la parada.', true)
    }
  }

  async function handleToggleTravelMode(event) {
    if (!token || !detail?.trip) return
    const nextActive = !detail.trip.travel_mode_active
    try {
      await api(`trips/${detail.trip.id}`, {
        method: 'PATCH',
        token,
        body: { travelModeActive: nextActive },
      })
      triggerDropletBurst(event?.currentTarget, nextActive ? 'nature' : 'compare', { count: 14 })
      notify(nextActive ? 'Modo Viaje activado: avisos de emergencia y ruta a mano.' : 'Modo Viaje pausado.')
      await Promise.all([loadDetail(detail.trip.id), loadTrips(detail.trip.id)])
    } catch (err) {
      notify(err.message || 'No se pudo cambiar el Modo Viaje.', true)
    }
  }

  async function handleDeleteTrip() {
    if (!token || !detail?.trip) return
    try {
      await api(`trips/${detail.trip.id}`, { method: 'DELETE', token })
      notify('Expedición eliminada de tu libreta.')
      setDetail(null)
      setSelectedId('')
      await loadTrips()
    } catch (err) {
      notify(err.message || 'No se pudo eliminar el viaje.', true)
    }
  }

  async function handleAddExpense(event) {
    event.preventDefault()
    if (!token || !selectedId) return
    const submitBtn = event.currentTarget.querySelector('button[type="submit"]')
    try {
      await api(`trips/${selectedId}/expenses`, {
        method: 'POST',
        token,
        body: {
          description: expenseForm.description,
          category: expenseForm.category,
          amount: Number(expenseForm.amount),
          currency: expenseForm.currency,
          paidBy: expenseForm.paidBy || 'Yo',
          splitBetween: Number(expenseForm.splitBetween || 1),
          isEstimate: Boolean(expenseForm.isEstimate),
        },
      })
      triggerDropletBurst(submitBtn, 'star', { count: 11 })
      setExpenseForm((prev) => ({ ...prev, description: '', amount: '' }))
      notify('Gasto anotado en el libro contable del viaje.')
      await Promise.all([loadDetail(selectedId), loadTrips(selectedId)])
    } catch (err) {
      notify(err.message || 'Revisa el monto o descripción del gasto.', true)
    }
  }

  async function handleDeleteExpense(expenseId) {
    if (!token || !selectedId) return
    try {
      await api(`trips/${selectedId}/expenses/${expenseId}`, { method: 'DELETE', token })
      notify('Gasto eliminado.')
      await Promise.all([loadDetail(selectedId), loadTrips(selectedId)])
    } catch (err) {
      notify(err.message || 'No se pudo eliminar el gasto.', true)
    }
  }

  async function handleTogglePacking(item, event) {
    if (!token || !selectedId) return
    try {
      await api(`trips/${selectedId}/packing/${item.id}`, {
        method: 'PATCH',
        token,
        body: { packed: !item.packed },
      })
      if (!item.packed) triggerDropletBurst(event?.currentTarget, 'nature', { count: 9 })
      await loadDetail(selectedId)
    } catch (err) {
      notify(err.message || 'No se pudo actualizar el equipaje.', true)
    }
  }

  async function handleAddPacking(event) {
    event.preventDefault()
    if (!token || !selectedId || !packingLabel.trim()) return
    try {
      await api(`trips/${selectedId}/packing`, {
        method: 'POST',
        token,
        body: { label: packingLabel.trim(), category: 'general' },
      })
      setPackingLabel('')
      await loadDetail(selectedId)
    } catch (err) {
      notify(err.message || 'No se pudo agregar el artículo.', true)
    }
  }

  const trip = detail?.trip ?? null
  const stops = useMemo(() => trip?.stops ?? [], [trip])
  const expenses = useMemo(() => trip?.expenses ?? [], [trip])
  const packing = useMemo(() => trip?.packing ?? [], [trip])

  const targetCanton = useMemo(() => {
    if (!trip) return null
    return trip.canton_code || stops.find((s) => s.place_canton)?.place_canton || null
  }, [trip, stops])

  const heroCover = useMemo(() => {
    const firstSlug = stops.find((s) => s.place_slug)?.place_slug
    const photo = firstSlug ? catalogPhoto(firstSlug) : null
    return photo?.src || photos.national?.src || photos.forest?.src
  }, [stops])

  const expenseSummary = useMemo(() => {
    const sellRate = detail?.rate?.venta || null
    let totalCrc = 0
    for (const exp of expenses) {
      if (exp.currency === 'CRC') totalCrc += Number(exp.amount || 0)
      else if (exp.currency === 'USD' && sellRate) totalCrc += Number(exp.amount || 0) * sellRate
    }
    const travelers = Math.max(1, Number(trip?.travelers_count || 1))
    return {
      totalCrc: Math.round(totalCrc),
      perPersonCrc: Math.round(totalCrc / travelers),
      totalUsd: sellRate ? totalCrc / sellRate : null,
      perPersonUsd: sellRate ? totalCrc / travelers / sellRate : null,
    }
  }, [expenses, detail?.rate?.venta, trip?.travelers_count])

  const tripMapPlaces = useMemo(() => {
    const slugSet = new Set(stops.map((s) => s.place_slug).filter(Boolean))
    return mappablePlaces.filter((p) => slugSet.has(p.slug))
  }, [mappablePlaces, stops])

  if (!token) {
    return (
      <section className="tn-page">
        <header className="tn-masthead">
          <div className="tn-masthead-copy">
            <div className="tn-kicker-row">
              <span className="tn-kicker"><Compass size={13} /> Cuaderno de Ruta · P07</span>
            </div>
            <h2>Mis viajes, presupuestos y modo viaje</h2>
            <p>Inicia sesión en el pasaporte para organizar itinerarios, dividir gastos con precios reales de RECOPE y BCCR, y llevar tu lista de equipaje.</p>
          </div>
        </header>
      </section>
    )
  }

  return (
    <section className="tn-page trips-page" aria-label="Planificador de viajes y presupuesto P07">
      <header className="rutea-page-hero rutea-page-hero--trips">
        <img className="rutea-page-hero-bg" src={photos.volcano.src} alt="" aria-hidden="true" />
        <div className="rutea-page-hero-scrim" aria-hidden="true" />
        <div className="rutea-page-hero-inner">
          <div className="rutea-page-hero-top">
            <span className="rutea-page-hero-kicker">
              <RouteIcon size={13} aria-hidden="true" /> Expedición &amp; Presupuesto · Costa Rica
            </span>
            <span className="rutea-page-hero-pill">
              FOLIO #{String(trips.length).padStart(2, '0')} · RECOPE &amp; BCCR
            </span>
          </div>

          <div className="rutea-page-hero-grid">
            <div className="rutea-page-hero-copy">
              <p className="rutea-page-hero-script">Planificá cada kilómetro sin sorpresas</p>
              <h2>Mis viajes, costos y modo viaje</h2>
              <p>
                Calculá distancias de ruta, combustible con tarifa oficial RECOPE, tipo de cambio BCCR y división grupal sin cifras ocultas ni inventadas.
              </p>

              <div className="rutea-page-hero-metrics">
                <span className="rutea-hero-chip rutea-hero-chip--sky">
                  <Compass size={14} aria-hidden="true" />
                  <strong>{trips.length}</strong> {trips.length === 1 ? 'viaje activo' : 'viajes activos'}
                </span>
                <span className="rutea-hero-chip rutea-hero-chip--amber">
                  <MapPin size={14} aria-hidden="true" />
                  <strong>{stops.length}</strong> {stops.length === 1 ? 'parada' : 'paradas'} en ruta
                </span>
                <span className="rutea-hero-chip rutea-hero-chip--emerald">
                  <Wallet size={14} aria-hidden="true" />
                  <strong>{expenses.length}</strong> {expenses.length === 1 ? 'gasto' : 'gastos'}
                </span>
              </div>

              <div className="rutea-page-hero-actions">
                <button
                  type="button"
                  className="rutea-hero-btn rutea-hero-btn--primary"
                  onClick={() => setShowCreate((v) => !v)}
                >
                  <Plus size={16} aria-hidden="true" />
                  {showCreate ? 'Cerrar formulario' : 'Nueva expedición'}
                </button>
                <button
                  type="button"
                  className={`rutea-hero-btn rutea-hero-btn--glass${showComparator ? ' is-active' : ''}`}
                  onClick={() => setShowComparator((v) => !v)}
                >
                  <Calculator size={16} aria-hidden="true" />
                  {showComparator ? 'Ocultar comparador' : 'Calcular ruta y costos'}
                </button>
                {calendarState.connected ? (
                  <button type="button" className="rutea-hero-btn rutea-hero-btn--glass"
                    onClick={disconnectGoogleCalendar} disabled={calendarBusy}>
                    <Calendar size={16} aria-hidden="true" />
                    {calendarBusy ? 'Desconectando…' : 'Google Calendar conectado · Desconectar'}
                  </button>
                ) : (
                  <button type="button" className="rutea-hero-btn rutea-hero-btn--glass"
                    onClick={connectGoogleCalendar} disabled={calendarBusy || !calendarState.enabled}
                    title={!calendarState.enabled ? 'Falta configurar Google Calendar en el backend.' : undefined}>
                    <Calendar size={16} aria-hidden="true" />
                    {calendarBusy ? 'Conectando…' : 'Conectar Google Calendar'}
                  </button>
                )}
              </div>
            </div>

            <div className="rutea-page-hero-polaroids" aria-hidden="true">
              <figure className="rutea-hero-polaroid rutea-hero-polaroid--back">
                <img src={photos.beach.src} alt="" loading="lazy" />
                <figcaption>Costa Pacífico</figcaption>
              </figure>
              <figure className="rutea-hero-polaroid rutea-hero-polaroid--front">
                <img src={photos.forest.src} alt="" loading="lazy" />
                <figcaption>Rutas verdes</figcaption>
              </figure>
            </div>
          </div>
        </div>
      </header>

      {status && (
        <div role="status" className={`tn-status-toast ${statusError ? 'is-error' : ''}`}>
          {status}
        </div>
      )}

      {showComparator && (
        <section className="tn-card tn-card-warm" aria-label="Comparador rápido de ruta y combustible">
          <div className="tn-section-head">
            <div>
              <h3>Comparador rápido de ruta y costos reales</h3>
              <small>Combina distancia geográfica, consumo estimado, entradas declaradas y precio oficial RECOPE.</small>
            </div>
            {fuelData?.products?.length > 0 && (
              <span className="tn-badge tn-badge-ok"><Fuel size={13} /> Tarifas RECOPE cargadas</span>
            )}
          </div>

          <form onSubmit={handleEstimateRoute}>
            <div className="tn-field-grid">
              <label className="tn-field">
                Origen en catálogo
                <select value={calcForm.fromSlug} onChange={(e) => setCalcForm((p) => ({ ...p, fromSlug: e.target.value }))} required>
                  <option value="">Selecciona origen…</option>
                  {mappablePlaces.map((p) => (
                    <option key={p.slug} value={p.slug}>{p.name} ({p.province})</option>
                  ))}
                </select>
              </label>

              <label className="tn-field">
                Destino en catálogo
                <select value={calcForm.toSlug} onChange={(e) => setCalcForm((p) => ({ ...p, toSlug: e.target.value }))} required>
                  <option value="">Selecciona destino…</option>
                  {mappablePlaces.map((p) => (
                    <option key={p.slug} value={p.slug}>{p.name} ({p.province})</option>
                  ))}
                </select>
              </label>

              <label className="tn-field">
                Modalidad
                <select value={calcForm.profile} onChange={(e) => setCalcForm((p) => ({ ...p, profile: e.target.value }))}>
                  <option value="driving-car">Vehículo (carretera)</option>
                  <option value="foot-walking">A pie (caminata)</option>
                </select>
              </label>

              <label className="tn-field">
                Combustible RECOPE
                <select value={calcForm.fuelProduct} onChange={(e) => setCalcForm((p) => ({ ...p, fuelProduct: e.target.value }))}>
                  <option value="SUPER">Gasolina Súper</option>
                  <option value="PLUS">Gasolina Regular / Plus 91</option>
                  <option value="DIESEL">Diésel</option>
                </select>
              </label>

              <label className="tn-field">
                Consumo (L / 100 km)
                <input type="number" min="0" max="40" step="0.5" value={calcForm.litersPer100Km}
                  onChange={(e) => setCalcForm((p) => ({ ...p, litersPer100Km: e.target.value }))} />
              </label>

              <label className="tn-field">
                Entradas estimadas (CRC)
                <input type="number" min="0" step="100" value={calcForm.entranceFeesCrc}
                  onChange={(e) => setCalcForm((p) => ({ ...p, entranceFeesCrc: e.target.value }))} />
              </label>

              <label className="tn-field">
                Viajeros
                <input type="number" min="1" max="30" value={calcForm.travelersCount}
                  onChange={(e) => setCalcForm((p) => ({ ...p, travelersCount: e.target.value }))} />
              </label>
            </div>

            <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="submit" className="tn-btn tn-btn-lagoon" disabled={estimating}>
                <Calculator size={16} />
                {estimating ? 'Calculando ruta…' : 'Estimar distancia y presupuesto'}
              </button>
            </div>
          </form>

          {estimate && (
            <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="p07-kpi-strip">
                <div className="p07-kpi">
                  <span>Distancia · {estimate.route?.provider}</span>
                  <strong>{estimate.route?.distanceKm ?? '—'} km · {estimate.route?.durationMinutes ?? '—'} min</strong>
                </div>
                <div className="p07-kpi">
                  <span>Combustible ({estimate.fuel?.selectedProduct ?? 'RECOPE'})</span>
                  <strong>{currencyCrc.format(estimate.fuel?.estimatedFuelCostCrc ?? 0)} ({estimate.fuel?.litersEstimated ?? 0} L)</strong>
                </div>
                <div className="p07-kpi">
                  <span>Total / por persona</span>
                  <strong>
                    {currencyCrc.format(estimate.costs?.totalCrc ?? 0)} ({currencyCrc.format(estimate.costs?.perPersonCrc ?? 0)} c/u)
                  </strong>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--rutea-ink-muted)' }}>
                Transparencia de cálculo: {estimate.costs?.labels?.fuelUnitPrice} · {estimate.costs?.labels?.fuelConsumption}
                {estimate.costs?.perPersonUsd != null && ` · Ref. ${currencyUsd.format(estimate.costs.perPersonUsd)} USD/persona`}
              </p>
            </div>
          )}
        </section>
      )}

      {showCreate && (
        <section className="tn-card" aria-label="Crear nueva expedición">
          <div className="tn-section-head">
            <h3>Abrir nueva página de viaje en la libreta</h3>
            <span className="tn-badge tn-badge-lagoon">Equipa lista climática automática</span>
          </div>
          <form onSubmit={handleCreateTrip}>
            <div className="tn-field-grid">
              <label className="tn-field">
                Nombre del viaje
                <input
                  placeholder="Ej. Volcán Irazú y Valle de Orosi"
                  value={newTrip.title}
                  onChange={(e) => setNewTrip((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </label>
              <label className="tn-field">
                Provincia principal
                <select
                  value={newTrip.provinceSlug}
                  onChange={(e) => setNewTrip((p) => ({ ...p, provinceSlug: e.target.value, cantonCode: '' }))}
                >
                  <option value="">Todas / Indefinida</option>
                  {provinces.map((prov) => (
                    <option key={prov.slug} value={prov.slug}>{prov.name}</option>
                  ))}
                </select>
              </label>
              <label className="tn-field">
                Cantón (para clima y equipaje)
                <select
                  value={newTrip.cantonCode}
                  onChange={(e) => setNewTrip((p) => ({ ...p, cantonCode: e.target.value }))}
                >
                  <option value="">Selecciona cantón…</option>
                  {cantonsForProvince.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                  ))}
                </select>
              </label>
              <label className="tn-field">
                Fecha inicio
                <input type="date" value={newTrip.startDate}
                  onChange={(e) => setNewTrip((p) => ({ ...p, startDate: e.target.value }))} required />
              </label>
              <label className="tn-field">
                Fecha fin
                <input type="date" value={newTrip.endDate} min={newTrip.startDate}
                  onChange={(e) => setNewTrip((p) => ({ ...p, endDate: e.target.value }))} required />
              </label>
              <label className="tn-field">
                Transporte
                <select value={newTrip.transportMode}
                  onChange={(e) => setNewTrip((p) => ({ ...p, transportMode: e.target.value }))}>
                  {Object.entries(TRANSPORT_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="tn-field">
                Presupuesto meta (CRC)
                <input type="number" min="0" step="500" placeholder="Opcional" value={newTrip.budgetCrc}
                  onChange={(e) => setNewTrip((p) => ({ ...p, budgetCrc: e.target.value }))} />
              </label>
              <label className="tn-field">
                Viajeros
                <input type="number" min="1" max="30" value={newTrip.travelersCount}
                  onChange={(e) => setNewTrip((p) => ({ ...p, travelersCount: e.target.value }))} />
              </label>
            </div>
            <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
              <button type="submit" className="tn-btn tn-btn-primary">
                <Plus size={16} /> Crear expedición
              </button>
              <button type="button" className="tn-btn tn-btn-secondary" onClick={() => setShowCreate(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Selector de viajes */}
      {trips.length > 0 && (
        <nav className="p07-trip-tabs" aria-label="Tus expediciones guardadas">
          {trips.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`p07-trip-tab ${t.id === selectedId ? 'active' : ''}`}
              onClick={() => setSelectedId(t.id)}
            >
              <Navigation size={15} />
              <div style={{ textAlign: 'left' }}>
                <strong>{t.title}</strong>
                <div>
                  <small>{formatDate(t.start_date)} · {t.stops_count ?? 0} paradas · {currencyCrc.format(t.spent_crc ?? 0)}</small>
                </div>
              </div>
            </button>
          ))}
        </nav>
      )}

      {loadingList && trips.length === 0 && (
        <RuteaLoader
          title="Abriendo tus cuadernos de viaje…"
          subtitle="Cargando itinerarios, paradas y gastos compartidos"
        />
      )}

      {!loadingList && trips.length === 0 && (
        <div className="tn-empty">
          <strong>Todavía no tienes expediciones guardadas.</strong>
          <p>Pulsa &ldquo;Nueva expedición&rdquo; arriba para armar tu primer itinerario con equipaje climático y control de gastos.</p>
        </div>
      )}

      {trip && (
        <>
          {/* Hero Expedición P07 */}
          <article className="p07-hero">
            {heroCover && <img className="p07-hero-bg" src={heroCover} alt="" aria-hidden="true" />}
            <div className="p07-hero-inner">
              <div>
                <span className={`p07-mode-badge ${trip.travel_mode_active ? 'live' : ''}`}>
                  <Compass size={13} />
                  {trip.travel_mode_active ? 'Modo viaje activo · En ruta' : 'Modo planificación'}
                </span>
                <h3>{trip.title}</h3>
                <div className="p07-hero-meta">
                  <span><Calendar size={14} style={{ verticalAlign: '-2px' }} /> {formatDate(trip.start_date)} al {formatDate(trip.end_date)}</span>
                  <span>· {TRANSPORT_LABELS[trip.transport_mode] || trip.transport_mode}</span>
                  <span>· <Users size={14} style={{ verticalAlign: '-2px' }} /> {trip.travelers_count} viajero(s)</span>
                  {trip.budget_crc != null && <span>· Meta {currencyCrc.format(trip.budget_crc)}</span>}
                </div>
              </div>

              <div className="p07-hero-actions">
                <button
                  type="button"
                  className={`tn-btn ${trip.travel_mode_active ? 'tn-btn-secondary' : 'tn-btn-primary'}`}
                  onClick={handleToggleTravelMode}
                >
                  <Navigation size={15} />
                  {trip.travel_mode_active ? 'Pausar modo viaje' : 'Activar modo viaje'}
                </button>
                <button
                  type="button"
                  className="tn-btn tn-btn-terracotta"
                  onClick={handleDeleteTrip}
                  title="Eliminar este viaje"
                >
                  <Trash2 size={15} /> Eliminar
                </button>
              </div>
            </div>
          </article>

          {/* Seguridad / Bomberos CR */}
          {detail?.safety && (trip.travel_mode_active || (detail.safety.bulletins?.length ?? 0) > 0) && (
            <section className="tn-card p07-safety-card" aria-label="Seguridad y avisos oficiales Bomberos CR">
              <div className="tn-section-head" style={{ marginBottom: 8 }}>
                <h4 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldAlert size={18} color="#B85C38" />
                  Asistencia y avisos en ruta · Emergencias {detail.safety.emergencyNumber} · Bomberos {detail.safety.bomberosPhone}
                </h4>
                <a href={detail.safety.sourceUrl} target="_blank" rel="noopener noreferrer" className="tn-badge tn-badge-warn">
                  {detail.safety.source}
                </a>
              </div>
              {detail.safety.tips?.length > 0 && (
                <ul style={{ margin: '0 0 8px', paddingLeft: 18, fontSize: '0.88rem' }}>
                  {detail.safety.tips.map((tip, i) => <li key={i}>{tip}</li>)}
                </ul>
              )}
              {detail.safety.bulletins?.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {detail.safety.bulletins.slice(0, 4).map((b, idx) => (
                    <a
                      key={b.id || idx}
                      href={b.link || b.url || detail.safety.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tn-badge tn-badge-earth"
                    >
                      <AlertTriangle size={12} /> {b.title}
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Grid P07: Izquierda Itinerario + Mapa | Derecha Presupuesto + RECOPE + Equipaje + Clima */}
          <div className="p07-grid">
            <div className="p07-col">
              <div className="agent-row">
                <AgentCard agentId="planificador" token={token} compact provinces={provinces} cantons={cantons} onSaveItinerary={saveAgentItinerary} />
                <AgentCard agentId="itinerario" token={token} compact provinces={provinces} cantons={cantons} onSaveItinerary={saveAgentItinerary} />
                <AgentCard agentId="presupuesto" token={token} compact provinces={provinces} cantons={cantons} />
                <AgentCard agentId="maleta" token={token} compact provinces={provinces} cantons={cantons} />
              </div>
              <ProactiveNudge
                surface="viaje"
                token={token}
                context={{
                  trip: {
                    title: trip.title,
                    startDate: trip.start_date,
                    stopsCount: stops.length,
                    stopsWithoutDay: stops.filter((stop) => !stop.day_number).length,
                    packingTotal: packing.length,
                    packingPacked: packing.filter((item) => item.packed).length,
                    expensesCount: expenses.length,
                    hasRoute: Boolean(detail?.route),
                  },
                }}
              />

              {/* Itinerario */}
              <section className="tn-card" aria-label="Itinerario paso a paso">
                <div className="tn-section-head">
                  <div>
                    <h3>Itinerario de paradas</h3>
                    <small>{loadingDetail ? 'Actualizando paradas…' : `${stops.length} parada(s) registradas`}</small>
                  </div>
                  {detail?.route && (
                    <span className="tn-badge tn-badge-lagoon">
                      {detail.route.distanceKm} km · {detail.route.durationMinutes} min ({detail.route.provider})
                    </span>
                  )}
                </div>

                {stops.length > 0 ? (
                  <div className="p07-timeline">
                    {stops.map((stop, index) => {
                      const title = stop.place_name || stop.custom_name || 'Parada sin nombre'
                      return (
                        <article key={stop.id} className={`p07-stop ${stop.visited_in_trip ? 'is-done' : ''}`}>
                          <div className="p07-stop-num">{String(index + 1).padStart(2, '0')}</div>
                          <div>
                            <div className="p07-stop-head">
                              <div>
                                <span className="tn-badge tn-badge-earth" style={{ marginRight: 8 }}>Día {stop.day_number}</span>
                                <strong>{title}</strong>
                              </div>
                              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                {stop.place_name && onVisitCatalog && (
                                  <button
                                    type="button"
                                    className="tn-btn tn-btn-secondary"
                                    style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                                    onClick={() => onVisitCatalog(stop.place_name)}
                                  >
                                    Ver en catálogo
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className={`tn-btn ${stop.visited_in_trip ? 'tn-btn-primary' : 'tn-btn-secondary'}`}
                                  style={{ padding: '5px 11px', fontSize: '0.8rem' }}
                                  onClick={(e) => handleToggleVisited(stop, e)}
                                >
                                  <CheckCircle2 size={14} />
                                  {stop.visited_in_trip ? 'Visitado' : 'Marcar visita'}
                                </button>
                              </div>
                            </div>
                            <p className="p07-stop-notes">
                              {stop.estimated_cost_crc > 0 && (
                                <>Costo {stop.cost_is_estimate ? 'estimado' : 'referencia'}: {currencyCrc.format(stop.estimated_cost_crc)} · </>
                              )}
                              {stop.notes || 'Sin notas adicionales de logística.'}
                            </p>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                ) : (
                  <div className="tn-empty">Agrega tu primera parada del catálogo o un punto personalizado abajo.</div>
                )}

                <form onSubmit={handleAddStop} style={{ marginTop: 18, paddingTop: 16, borderTop: '1px dashed rgba(176,137,104,0.45)' }}>
                  <h4 style={{ margin: '0 0 10px', color: 'var(--rutea-night)' }}>+ Añadir parada al itinerario</h4>
                  <div className="tn-field-grid">
                    <label className="tn-field">
                      Destino del catálogo
                      <select
                        value={stopForm.placeSlug}
                        onChange={(e) => setStopForm((p) => ({ ...p, placeSlug: e.target.value }))}
                      >
                        <option value="">Lugar personalizado…</option>
                        {places.map((p) => (
                          <option key={p.slug} value={p.slug}>{p.name} ({p.province})</option>
                        ))}
                      </select>
                    </label>
                    {!stopForm.placeSlug && (
                      <label className="tn-field">
                        Nombre personalizado
                        <input
                          placeholder="Ej. Soda El Mirador"
                          value={stopForm.customName}
                          onChange={(e) => setStopForm((p) => ({ ...p, customName: e.target.value }))}
                          required={!stopForm.placeSlug}
                        />
                      </label>
                    )}
                    <label className="tn-field">
                      Día del viaje
                      <input type="number" min="1" max="30" value={stopForm.dayNumber}
                        onChange={(e) => setStopForm((p) => ({ ...p, dayNumber: e.target.value }))} />
                    </label>
                    <label>Hora de la parada
                      <input type="time" value={stopForm.plannedTime}
                        onChange={(e) => setStopForm((p) => ({ ...p, plannedTime: e.target.value }))} />
                    </label>
                    <label className="tn-field">
                      Costo estimado (CRC)
                      <input type="number" min="0" step="500" value={stopForm.estimatedCostCrc}
                        onChange={(e) => setStopForm((p) => ({ ...p, estimatedCostCrc: e.target.value }))} />
                    </label>
                    <label className="tn-field">
                      Nota logística
                      <input
                        placeholder="Ej. Salir 6:30 a. m."
                        value={stopForm.notes}
                        onChange={(e) => setStopForm((p) => ({ ...p, notes: e.target.value }))}
                      />
                    </label>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <button type="submit" className="tn-btn tn-btn-primary">
                      <MapPin size={15} /> Guardar parada
                    </button>
                  </div>
                </form>
              </section>

              {/* Mapa del viaje */}
              <section className="tn-card" aria-label="Mapa de ruta del viaje">
                <div className="tn-section-head">
                  <h3>Trazado en mapa del viaje</h3>
                  <span className="tn-badge tn-badge-ok">{tripMapPlaces.length} punto(s) con GPS</span>
                </div>
                <InteractiveMap
                  token={token}
                  places={tripMapPlaces.length > 0 ? tripMapPlaces : mappablePlaces.slice(0, 20)}
                  provinces={provinces}
                  cantons={cantons}
                  routeGeometry={detail?.route?.geometry ?? []}
                  onSelectPlace={(pl) => onVisitCatalog && onVisitCatalog(pl.name)}
                />
              </section>
            </div>

            {/* Columna derecha: Presupuesto, RECOPE, Equipaje, Clima, BCCR */}
            <div className="p07-col">
              <section className="tn-card tn-card-warm" aria-label="Libro contable y presupuesto">
                <div className="tn-section-head">
                  <h3><Wallet size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Presupuesto y división</h3>
                  <span className="tn-badge tn-badge-lagoon">{trip.travelers_count} persona(s)</span>
                </div>

                <div className="p07-kpi-strip">
                  <div className="p07-kpi">
                    <span>Meta</span>
                    <strong>{trip.budget_crc != null ? currencyCrc.format(trip.budget_crc) : 'Sin meta'}</strong>
                  </div>
                  <div className="p07-kpi">
                    <span>Gastado</span>
                    <strong>{currencyCrc.format(expenseSummary.totalCrc)}</strong>
                  </div>
                  <div className="p07-kpi">
                    <span>Por persona</span>
                    <strong>{currencyCrc.format(expenseSummary.perPersonCrc)}</strong>
                  </div>
                </div>

                {expenseSummary.perPersonUsd != null && (
                  <p style={{ margin: '10px 0 0', fontSize: '0.82rem', color: 'var(--rutea-ink-muted)' }}>
                    <DollarSign size={13} style={{ verticalAlign: '-2px' }} /> Equiv. aprox. {currencyUsd.format(expenseSummary.totalUsd)} total ·{' '}
                    {currencyUsd.format(expenseSummary.perPersonUsd)} por persona (BCCR venta).
                  </p>
                )}

                {fuelData?.products?.length > 0 && (
                  <div className="p07-fuel-pill-bar" style={{ marginTop: 12 }}>
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Fuel size={14} /> RECOPE:
                    </strong>
                    {fuelData.products.slice(0, 3).map((prod) => (
                      <span key={prod.name}>
                        {prod.name}: <strong>{currencyCrc.format(prod.priceCrc)}/L</strong>
                      </span>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddExpense} style={{ marginTop: 14 }}>
                  <div className="tn-field-grid">
                    <label className="tn-field">
                      Concepto
                      <input
                        placeholder="Ej. Almuerzo soda local"
                        value={expenseForm.description}
                        onChange={(e) => setExpenseForm((p) => ({ ...p, description: e.target.value }))}
                        required
                      />
                    </label>
                    <label className="tn-field">
                      Categoría
                      <select
                        value={expenseForm.category}
                        onChange={(e) => setExpenseForm((p) => ({ ...p, category: e.target.value }))}
                      >
                        {Object.entries(EXPENSE_CATEGORIES).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </label>
                    <label className="tn-field">
                      Monto
                      <input type="number" min="1" step="any" value={expenseForm.amount}
                        onChange={(e) => setExpenseForm((p) => ({ ...p, amount: e.target.value }))} required />
                    </label>
                    <label className="tn-field">
                      Moneda
                      <select
                        value={expenseForm.currency}
                        onChange={(e) => setExpenseForm((p) => ({ ...p, currency: e.target.value }))}
                      >
                        <option value="CRC">CRC (₡)</option>
                        <option value="USD">USD ($)</option>
                      </select>
                    </label>
                    <label className="tn-field">
                      Pagó
                      <input
                        value={expenseForm.paidBy}
                        onChange={(e) => setExpenseForm((p) => ({ ...p, paidBy: e.target.value }))}
                      />
                    </label>
                    <label className="tn-field">
                      Dividir entre
                      <input type="number" min="1" max="30" value={expenseForm.splitBetween}
                        onChange={(e) => setExpenseForm((p) => ({ ...p, splitBetween: e.target.value }))} />
                    </label>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <button type="submit" className="tn-btn tn-btn-primary">
                      <Plus size={15} /> Registrar gasto
                    </button>
                  </div>
                </form>

                {expenses.length > 0 && (
                  <div className="p07-expense-list">
                    {expenses.map((exp) => (
                      <div key={exp.id} className="p07-expense-row">
                        <div>
                          <strong>{exp.description}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--rutea-ink-muted)' }}>
                            {EXPENSE_CATEGORIES[exp.category] || exp.category} · Pagó {exp.paid_by} · entre {exp.split_between}
                            {exp.is_estimate ? ' (estimado)' : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <strong>
                            {exp.currency === 'USD' ? currencyUsd.format(exp.amount) : currencyCrc.format(exp.amount)}
                          </strong>
                          <button
                            type="button"
                            className="tn-btn tn-btn-terracotta"
                            style={{ padding: '4px 8px' }}
                            aria-label={`Eliminar gasto ${exp.description}`}
                            onClick={() => handleDeleteExpense(exp.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Equipaje */}
              <section className="tn-card" aria-label="Lista de equipaje">
                <div className="tn-section-head">
                  <h3><Backpack size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Mochila y equipo</h3>
                  <span className="tn-badge tn-badge-ok">
                    {packing.filter((i) => i.packed).length}/{packing.length} listo
                  </span>
                </div>

                {packing.length > 0 ? (
                  <div className="p07-packing-list">
                    {packing.map((item) => (
                      <label key={item.id} className={`p07-packing-item ${item.packed ? 'checked' : ''}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(item.packed)}
                          onChange={(e) => handleTogglePacking(item, e)}
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--rutea-ink-muted)' }}>
                    Añade artículos esenciales para esta salida.
                  </p>
                )}

                <form onSubmit={handleAddPacking} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <input
                    style={{
                      flex: 1,
                      padding: '8px 11px',
                      borderRadius: 10,
                      border: '1.5px solid rgba(176,137,104,0.5)',
                      background: '#FFFDF8',
                    }}
                    placeholder="Ej. Capa impermeable o linterna…"
                    value={packingLabel}
                    onChange={(e) => setPackingLabel(e.target.value)}
                  />
                  <button type="submit" className="tn-btn tn-btn-secondary">Añadir</button>
                </form>
              </section>

              {targetCanton && (
                <WeatherCard
                  canton={targetCanton}
                  token={token}
                  onAlternative={(name) => onVisitCatalog && onVisitCatalog(name)}
                />
              )}

              <ExchangeRate token={token} convert />
            </div>
          </div>
        </>
      )}
    </section>
  )
}
