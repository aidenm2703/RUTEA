import { useEffect, useState } from 'react'
import { Calculator, CheckCircle2, Compass, Fuel, Navigation, ShieldAlert, Trash2 } from 'lucide-react'
import { api } from './services/api'
import ExchangeRate from './ExchangeRate'
import WeatherCard from './WeatherCard'
import InteractiveMap from './InteractiveMap'
import TripCalendar from './TripCalendar'
import { holidaysForYear } from './utils/costa-rica-holidays'
import PushNotifications from './PushNotifications'

const todayCR = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date())

export default function Trips({ token, provinces, cantons, places, onVisitCatalog }) {
  const [trips, setTrips] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [fuelData, setFuelData] = useState(null)
  const [weatherCanton, setWeatherCanton] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  // Cost comparator state
  const mappable = places.filter((p) => p.latitude != null && p.longitude != null)
  const [originSlug, setOriginSlug] = useState(mappable[0]?.slug ?? '')
  const [destSlug, setDestSlug] = useState(mappable[1]?.slug ?? '')
  const [fuelProduct, setFuelProduct] = useState('SUPER')
  const [litersPer100, setLitersPer100] = useState('8.5')
  const [entranceFees, setEntranceFees] = useState('0')
  const [groupSize, setGroupSize] = useState('2')
  const [estimate, setEstimate] = useState(null)
  const [optimization, setOptimization] = useState(null)

  const [reload, setReload] = useState(0)

  const refreshTrips = () => setReload((n) => n + 1)

  async function loadDetail(id) {
    if (!id) { setDetail(null); return }
    const res = await api(`trips/${id}`, { token })
    setDetail(res)
  }

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const opts = { token, signal: controller.signal }
    api('trips', opts)
      .then((res) => {
        if (controller.signal.aborted) return
        setTrips(res.trips)
        setSelectedId((prev) => prev || res.trips[0]?.id || '')
      })
      .catch((e) => { if (!controller.signal.aborted) setError(e.message) })
    api('trips/fuel-prices', opts)
      .then((res) => { if (!controller.signal.aborted) setFuelData(res.fuel) })
      .catch(() => {})
    return () => controller.abort()
  }, [token, reload])

  useEffect(() => {
    if (!selectedId || !token) return
    const controller = new AbortController()
    api(`trips/${selectedId}`, { token, signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted) setDetail(res) })
      .catch((e) => { if (!controller.signal.aborted) setError(e.message) })
    return () => controller.abort()
  }, [selectedId, token])

  async function createTrip(event) {
    event.preventDefault()
    setBusy(true); setError(''); setStatus('')
    const fd = new FormData(event.currentTarget)
    try {
      const stopSlug = fd.get('firstStop')
      const res = await api('trips', {
        token,
        method: 'POST',
        body: {
          title: fd.get('title'),
          provinceSlug: fd.get('provinceSlug') || null,
          cantonCode: fd.get('cantonCode') ? Number(fd.get('cantonCode')) : null,
          startDate: fd.get('startDate'),
          endDate: fd.get('endDate'),
          transportMode: fd.get('transportMode'),
          budgetCrc: fd.get('budgetCrc') ? Number(fd.get('budgetCrc')) : null,
          travelersCount: Number(fd.get('travelersCount') || 1),
          stopSlugs: stopSlug ? [stopSlug] : [],
        },
      })
      await refreshTrips()
      setSelectedId(res.trip.id)
      setStatus('Viaje creado y guardado.')
      event.currentTarget.reset()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function compareCosts(event) {
    event.preventDefault()
    const a = mappable.find((p) => p.slug === originSlug)
    const b = mappable.find((p) => p.slug === destSlug)
    if (!a || !b) return
    setBusy(true); setError('')
    try {
      const res = await api('trips/route-estimate', {
        token,
        method: 'POST',
        body: {
          points: [{ lat: Number(a.latitude), lon: Number(a.longitude) }, { lat: Number(b.latitude), lon: Number(b.longitude) }],
          fuelProduct,
          litersPer100Km: Number(litersPer100),
          entranceFeesCrc: Number(entranceFees),
          travelersCount: Number(groupSize),
        },
      })
      setEstimate(res)
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function addStop(event) {
    event.preventDefault()
    if (!detail?.trip) return
    const fd = new FormData(event.currentTarget)
    setBusy(true); setError('')
    try {
      const res = await api(`trips/${detail.trip.id}/stops`, {
        token,
        method: 'POST',
        body: {
          placeSlug: fd.get('placeSlug') || null,
          dayNumber: Number(fd.get('dayNumber') || 1),
          estimatedCostCrc: Number(fd.get('estimatedCostCrc') || 0),
          notes: fd.get('notes') || null,
        },
      })
      setDetail((prev) => ({ ...prev, trip: res.trip }))
      await loadDetail(detail.trip.id)
      event.currentTarget.reset()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function optimizeTrip() {
    if (!detail?.trip) return
    setBusy(true); setError(''); setStatus('')
    try {
      const result = await api(`trips/${detail.trip.id}/optimize`, { token, method: 'POST', body: {} })
      setDetail((current) => ({ ...current, trip: result.trip }))
      setOptimization(result)
      setStatus(result.message)
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  async function addExpense(event) {
    event.preventDefault()
    if (!detail?.trip) return
    const fd = new FormData(event.currentTarget)
    setBusy(true); setError('')
    try {
      const res = await api(`trips/${detail.trip.id}/expenses`, {
        token,
        method: 'POST',
        body: {
          description: fd.get('description'),
          category: fd.get('category'),
          amount: Number(fd.get('amount')),
          currency: fd.get('currency'),
          paidBy: fd.get('paidBy') || 'Yo',
          splitBetween: Number(fd.get('splitBetween') || 1),
          isEstimate: fd.has('isEstimate'),
        },
      })
      setDetail((prev) => ({ ...prev, trip: res.trip }))
      event.currentTarget.reset()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }

  async function toggleStopVisited(stop) {
    if (!detail?.trip) return
    const res = await api(`trips/${detail.trip.id}/stops/${stop.id}`, {
      token,
      method: 'PATCH',
      body: { visitedInTrip: !stop.visited_in_trip },
    })
    setDetail((prev) => ({ ...prev, trip: res.trip }))
    setStatus(!stop.visited_in_trip && stop.place_slug ? 'Parada marcada y sellada en tu pasaporte.' : 'Estado actualizado.')
  }

  async function toggleTravelMode() {
    if (!detail?.trip) return
    const res = await api(`trips/${detail.trip.id}`, {
      token,
      method: 'PATCH',
      body: { travelModeActive: !detail.trip.travel_mode_active },
    })
    setDetail((prev) => ({ ...prev, trip: res.trip }))
  }

  async function togglePack(item) {
    const res = await api(`trips/${detail.trip.id}/packing/${item.id}`, {
      token,
      method: 'PATCH',
      body: { packed: !item.packed },
    })
    setDetail((prev) => ({ ...prev, trip: res.trip }))
  }

  const trip = detail?.trip
  const sellRate = detail?.rate?.venta || estimate?.costs?.exchangeRate?.venta || null
  const expensesCrc = (trip?.expenses ?? []).reduce((acc, e) => acc + (e.currency === 'USD' && sellRate ? Number(e.amount) * sellRate : Number(e.amount)), 0)
  const perTravelerTrip = trip ? Math.round(expensesCrc / Math.max(1, trip.travelers_count)) : 0

  return (
    <section aria-labelledby="trips-title">
      <header className="page-heading">
        <p className="eyebrow"><Navigation size={16} aria-hidden="true" /> Planificación y ruta en vivo</p>
        <h1 id="trips-title">Mis viajes, costos y modo viaje</h1>
      </header>

      {error && <p className="field-note" role="alert">{error}</p>}
      {status && <p className="field-note" role="status">{status}</p>}

      <div className="passport-forms">
        <ExchangeRate token={token} convert />
        <section className="panel">
          <h2><Fuel size={20} aria-hidden="true" /> Precios oficiales RECOPE</h2>
          {fuelData?.products?.length ? (
            <>
              <ul>
                {fuelData.products.map((p) => (
                  <li key={p.id}><strong>{p.name}</strong>: ₡{Number(p.priceCrc).toLocaleString('es-CR')} / L ({p.effectiveDate})</li>
                ))}
              </ul>
              <small>Fuente: {fuelData.source}{fuelData.stale ? ' (último dato guardado)' : ''}</small>
            </>
          ) : <p>Consultando precios de combustible…</p>}
        </section>
      </div>

      <section className="panel" style={{ marginTop: '16px' }}>
        <h2><Calculator size={20} aria-hidden="true" /> Comparador de rutas, combustible y gastos compartidos</h2>
        <form className="filter-bar" onSubmit={compareCosts}>
          <label className="province-field">Origen
            <select value={originSlug} onChange={(e) => setOriginSlug(e.target.value)}>
              {mappable.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          </label>
          <label className="province-field">Destino
            <select value={destSlug} onChange={(e) => setDestSlug(e.target.value)}>
              {mappable.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          </label>
          <label className="province-field">Combustible
            <select value={fuelProduct} onChange={(e) => setFuelProduct(e.target.value)}>
              <option value="SUPER">Súper</option>
              <option value="PLUS 91">Regular (Plus 91)</option>
              <option value="DIESEL">Diésel</option>
            </select>
          </label>
          <label className="province-field">Consumo (L/100 km)
            <input type="number" step="0.5" min="0" max="40" value={litersPer100} onChange={(e) => setLitersPer100(e.target.value)} />
          </label>
          <label className="province-field">Entradas/otros (₡)
            <input type="number" min="0" step="500" value={entranceFees} onChange={(e) => setEntranceFees(e.target.value)} />
          </label>
          <label className="province-field">Viajeros
            <input type="number" min="1" max="30" value={groupSize} onChange={(e) => setGroupSize(e.target.value)} />
          </label>
          <button type="submit" disabled={busy}>Calcular ruta y costo</button>
        </form>
        {estimate && (
          <div className="field-note" role="status">
            <p><strong>Ruta ({estimate.route.provider}):</strong> {estimate.route.distanceKm} km · {estimate.route.durationMinutes} min {estimate.route.isEstimate ? '(estimación geodésica)' : '(ruta vial verificada)'}</p>
            <p><strong>Combustible:</strong> ~{estimate.fuel.litersEstimated} L ({estimate.fuel.selectedProduct || 'Sin dato'}) → ₡{estimate.fuel.estimatedFuelCostCrc.toLocaleString('es-CR')} <small>[{estimate.costs.labels.fuelUnitPrice} + {estimate.costs.labels.fuelConsumption}]</small></p>
            <p><strong>Total estimado:</strong> ₡{estimate.costs.totalCrc.toLocaleString('es-CR')} {estimate.costs.totalUsd != null ? `(≈ $${estimate.costs.totalUsd})` : ''} · <strong>Por persona ({groupSize}):</strong> ₡{estimate.costs.perPersonCrc.toLocaleString('es-CR')} {estimate.costs.perPersonUsd != null ? `(≈ $${estimate.costs.perPersonUsd})` : ''}</p>
          </div>
        )}
      </section>

      <div className="passport-forms" style={{ marginTop: '16px' }}>
        <section className="panel">
          <h2>Planificar nuevo viaje</h2>
          <form onSubmit={createTrip}>
            <label>Nombre del viaje <input name="title" required minLength={2} maxLength={120} placeholder="Ej. Fin de semana en Cartago" /></label>
            <label>Provincia principal
              <select name="provinceSlug">
                <option value="">Opcional</option>
                {provinces.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </label>
            <label>Cantón para clima y alertas
              <select name="cantonCode">
                <option value="">Opcional</option>
                {cantons.map((c) => <option key={c.code} value={c.code}>{c.name} · {c.code}</option>)}
              </select>
            </label>
            <div className="place-actions">
              <label>Inicio <input type="date" name="startDate" required defaultValue={todayCR()} /></label>
              <label>Fin <input type="date" name="endDate" required defaultValue={todayCR()} /></label>
            </div>
            <label>Transporte
              <select name="transportMode">
                <option value="car">Vehículo propio</option>
                <option value="bus">Autobús público</option>
                <option value="shuttle">Transporte turístico</option>
                <option value="walk">Caminata</option>
                <option value="mixed">Mixto</option>
              </select>
            </label>
            <div className="place-actions">
              <label>Presupuesto (₡) <input type="number" name="budgetCrc" min="0" placeholder="50000" /></label>
              <label>Viajeros <input type="number" name="travelersCount" min="1" max="30" defaultValue="1" /></label>
            </div>
            <label>Primera parada del catálogo
              <select name="firstStop">
                <option value="">Agregar después</option>
                {places.slice(0, 100).map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </label>
            <button disabled={busy}>Guardar viaje</button>
          </form>
        </section>

        <section className="panel">
          <h2>Clima rápido y Plan B por cantón</h2>
          <label>Cantón del viaje
            <select value={weatherCanton} onChange={(e) => setWeatherCanton(e.target.value)}>
              <option value="">Elige un cantón</option>
              {cantons.map(({ code, name }) => <option key={code} value={code}>{name} · {code}</option>)}
            </select>
          </label>
          {weatherCanton && (
            <WeatherCard
              key={weatherCanton}
              canton={weatherCanton}
              token={token}
              rainAlternatives={places.filter((place) => place.canton_code === Number(weatherCanton) && /^(museo|galería|teatro)$/i.test(place.subtype ?? '')).slice(0, 3)}
              onAlternative={onVisitCatalog}
            />
          )}
        </section>
      </div>

      <PushNotifications token={token} />

      {Boolean(trips.length) && (
        <section className="panel" style={{ marginTop: '16px' }}>
          <div className="section-title">
            <h2>Tus itinerarios guardados</h2>
            <div className="place-actions">
              <select aria-label="Elegir viaje" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                {trips.map((t) => <option key={t.id} value={t.id}>{t.title} ({String(t.start_date).slice(0, 10)})</option>)}
              </select>
              {trip && (
                <button type="button" className={trip.travel_mode_active ? '' : 'secondary'} onClick={toggleTravelMode}>
                  <Compass size={16} aria-hidden="true" /> {trip.travel_mode_active ? 'Modo viaje activo' : 'Activar Modo viaje'}
                </button>
              )}
              {trip && (
                <button type="button" className="secondary" aria-label="Eliminar viaje" onClick={async () => {
                  await api(`trips/${trip.id}`, { token, method: 'DELETE' })
                  setSelectedId(''); setDetail(null)
                  await refreshTrips()
                }}><Trash2 size={16} /></button>
              )}
            </div>
          </div>

          {trip && (
            <>
              {trip.travel_mode_active && (
                <div className="field-note" role="region" aria-label="Modo viaje activo">
                  <strong>Modo viaje activo · {trip.title}</strong>
                  <p>
                    Paradas completadas: {trip.stops.filter((s) => s.visited_in_trip).length} / {trip.stops.length}
                    {detail.forecast?.days?.[0] ? ` · Clima hoy: ${detail.forecast.days[0].minCelsius}–${detail.forecast.days[0].maxCelsius} °C (lluvia ${detail.forecast.days[0].rainProbability}%)` : ''}
                    {detail.airQuality ? ` · Calidad del aire: ${detail.airQuality.category} (AQI ${detail.airQuality.aqiMax ?? '—'})` : ''}
                  </p>
                  {detail.safety && (
                    <div>
                      <p><ShieldAlert size={14} aria-hidden="true" /> Emergencias CR: <strong>{detail.safety.emergencyNumber}</strong> · Bomberos: <strong>{detail.safety.bomberosPhone}</strong></p>
                      {Boolean(detail.safety.bulletins?.length) && (
                        <ul>
                          {detail.safety.bulletins.slice(0, 3).map((b) => (
                            <li key={b.id}>
                              <a href={b.url} target="_blank" rel="noopener noreferrer">{b.title}</a> ({b.date})
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}

              <TripCalendar token={token} trip={trip} places={places}
                onUpdated={(updatedTrip) => setDetail((current) => ({ ...current, trip: updatedTrip }))} />

              {detail.route && (
                <>
                  <p className="place-access">
                    Ruta del itinerario ({detail.route.provider}): {detail.route.distanceKm} km · {detail.route.durationMinutes} min
                  </p>
                  <InteractiveMap token={token} places={trip.stops.map((s) => ({ ...s, slug: s.place_slug || s.id, name: s.place_name || s.custom_name, latitude: s.lat, longitude: s.lon }))} routeGeometry={detail.route.geometry ?? []} />
                </>
              )}

              <div className="passport-forms" style={{ marginTop: '12px' }}>
                <div>
                  <h3>Paradas por día</h3>
                  <button type="button" className="secondary" disabled={busy || trip.stops.length < 2} onClick={optimizeTrip}>
                    <Navigation size={15} aria-hidden="true" /> Optimizar orden de paradas
                  </button>
                  {optimization && <p className="place-access">Distancia recalculada: {optimization.distanceKm} km · Combustible estimado: {optimization.fuel.estimatedCostCrc == null ? 'sin precio RECOPE disponible' : `₡${Number(optimization.fuel.estimatedCostCrc).toLocaleString('es-CR')}`}</p>}
                  <ul>
                    {trip.stops.map((s) => (
                      <li key={s.id}>
                        {(() => {
                          const date = new Date(`${String(trip.start_date).slice(0, 10)}T00:00:00.000Z`)
                          date.setUTCDate(date.getUTCDate() + Number(s.day_number) - 1)
                          const holiday = holidaysForYear(date.getUTCFullYear())[date.toISOString().slice(0, 10)]
                          return <strong className={holiday ? `trip-day-holiday-label holiday-${holiday.tone}` : ''}>
                            Día {s.day_number}: {s.place_name || s.custom_name}{holiday ? ` · ${holiday.icon} ${holiday.name}` : ''}
                          </strong>
                        })()}
                        {Number(s.estimated_cost_crc) > 0 && ` · ₡${Number(s.estimated_cost_crc).toLocaleString('es-CR')} (${s.cost_is_estimate ? 'estimado' : 'oficial'})`}
                        {' '}
                        <button type="button" className="secondary" onClick={() => toggleStopVisited(s)}>
                          <CheckCircle2 size={14} aria-hidden="true" /> {s.visited_in_trip ? 'Visitado' : 'Marcar visitado'}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <form onSubmit={addStop}>
                    <label>Agregar lugar
                      <select name="placeSlug" required>
                        <option value="">Selecciona un destino</option>
                        {places.slice(0, 120).map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
                      </select>
                    </label>
                    <div className="place-actions">
                      <label>Día <input type="number" name="dayNumber" min="1" max="30" defaultValue="1" /></label>
                      <label>Costo est. (₡) <input type="number" name="estimatedCostCrc" min="0" defaultValue="0" /></label>
                    </div>
                    <button className="secondary" disabled={busy}>Añadir parada</button>
                  </form>
                </div>

                <div>
                  <h3>Gastos y división grupal</h3>
                  <p>Total registrado: <strong>₡{Math.round(expensesCrc).toLocaleString('es-CR')}</strong> · Por viajero ({trip.travelers_count}): <strong>₡{perTravelerTrip.toLocaleString('es-CR')}</strong></p>
                  <ul>
                    {trip.expenses.map((e) => (
                      <li key={e.id}>
                        {e.description} ({e.category}): {e.currency} {Number(e.amount).toLocaleString('es-CR')} · pagó {e.paid_by} (÷{e.split_between}) {e.is_estimate ? '[Estimado]' : '[Real]'}
                      </li>
                    ))}
                  </ul>
                  <form onSubmit={addExpense}>
                    <label>Descripción <input name="description" required minLength={2} maxLength={140} placeholder="Ej. Almuerzo en soda" /></label>
                    <div className="place-actions">
                      <label>Categoría
                        <select name="category">
                          <option value="food">Alimentación</option>
                          <option value="fuel">Combustible</option>
                          <option value="transport">Transporte</option>
                          <option value="tickets">Entradas</option>
                          <option value="lodging">Hospedaje</option>
                          <option value="other">Otro</option>
                        </select>
                      </label>
                      <label>Monto <input type="number" name="amount" min="1" step="any" required /></label>
                      <label>Moneda <select name="currency"><option value="CRC">CRC</option><option value="USD">USD</option></select></label>
                    </div>
                    <div className="place-actions">
                      <label>Pagó <input name="paidBy" defaultValue="Yo" maxLength={60} /></label>
                      <label>Dividir entre <input type="number" name="splitBetween" min="1" max="30" defaultValue={trip.travelers_count} /></label>
                      <label><input type="checkbox" name="isEstimate" /> Es estimación</label>
                    </div>
                    <button className="secondary" disabled={busy}>Registrar gasto</button>
                  </form>
                </div>
              </div>

              {Boolean(trip.packing?.length) && (
                <div style={{ marginTop: '12px' }}>
                  <h3>Lista de equipaje</h3>
                  <ul className="access-filters">
                    {trip.packing.map((item) => (
                      <li key={item.id} style={{ listStyle: 'none' }}>
                        <label><input type="checkbox" checked={item.packed} onChange={() => togglePack(item)} /> {item.label}</label>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </section>
  )
}
