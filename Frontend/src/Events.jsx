import { useEffect, useState } from 'react'
import { api } from './services/api'
import Action from './Action'

const eventCategories = {
  '': 'Todas las categorías',
  concert: 'Conciertos',
  festival: 'Festivales',
  fair: 'Ferias',
  exhibition: 'Exposiciones',
  culture: 'Cultura',
  family: 'Familiar',
  nature: 'Naturaleza',
}

const fmt = new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const dateText = (value) => {
  try { return fmt.format(new Date(value + 'T00:00:00Z')) } catch { return value }
}

export default function Events({ token, province, canton, search }) {
  const [category, setCategory] = useState('')
  const [freeOnly, setFreeOnly] = useState(false)
  const [familyOnly, setFamilyOnly] = useState(false)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const params = new URLSearchParams()
    if (province) params.set('province', province)
    if (canton) params.set('canton', canton)
    if (category) params.set('category', category)
    if (freeOnly) params.set('freeOnly', 'true')
    if (familyOnly) params.set('familyOnly', 'true')
    if (search.trim()) params.set('search', search.trim())
    api(`explore/events?${params}`, { token, signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted) { setData(res); setError('') } })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [token, province, canton, category, freeOnly, familyOnly, search])

  return (
    <section aria-labelledby="events-title">
      <div className="section-title">
        <h2 id="events-title">Agenda turística y eventos próximos</h2>
        {data && <span role="status">{data.events.length} {data.events.length === 1 ? 'actividad' : 'actividades'}</span>}
      </div>
      <p>Conciertos, festivales, ferias, exposiciones y actividades culturales de Costa Rica (MCJ, agenda local y Ticketmaster).</p>
      <div className="filter-toggles" style={{ marginBottom: '16px' }}>
        <label>Categoría
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(eventCategories).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label><input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} /> Solo gratuitos</label>
        <label><input type="checkbox" checked={familyOnly} onChange={(e) => setFamilyOnly(e.target.checked)} /> Aptos para familia</label>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Cargando agenda cultural…</p>}
      {data && (
        <>
          {data.events.length ? (
            <div className="card-grid place-results-grid">
              {data.events.map((item) => (
                <article className="panel event-card" key={item.slug}>
                  <p className="eyebrow">
                    <time dateTime={item.start_date}>{dateText(item.start_date)}</time>
                    {item.end_date !== item.start_date && <> al <time dateTime={item.end_date}>{dateText(item.end_date)}</time></>}
                    {' · '}{item.source_name}
                  </p>
                  <h3>{item.title}</h3>
                  <p>{item.venue}</p>
                  <p>{item.description}</p>
                  <p className="place-access">
                    {item.is_free === true ? 'Entrada gratuita' : item.is_free === false ? 'De pago' : 'Condición por confirmar'}
                    {item.price_notes ? ` · ${item.price_notes}` : ''}
                  </p>
                  <Action kind="external" href={item.source_url}>Consultar al organizador</Action>
                </article>
              ))}
            </div>
          ) : (
            <p className="panel" role="status">No hay eventos confirmados para estos filtros.</p>
          )}
          <p className="event-more">
            <Action kind="external" href="https://agenda.mcj.go.cr/listado-eventos">Ver agenda oficial del Ministerio de Cultura y Juventud</Action>
          </p>
        </>
      )}
    </section>
  )
}
