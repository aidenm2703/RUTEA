import { useEffect, useRef, useState } from 'react'
import { Calendar, ExternalLink, MapPin, Sparkles, Ticket } from 'lucide-react'
import { api } from './services/api'
import AgentCard from './AgentCard'
import Pagination from './Pagination'
import { useGridPageSize } from './utils/useGridPageSize'

const MAX_EVENTS_PER_PAGE = 10

const EVENT_CATEGORIES = [
  { id: '', label: 'Todos' },
  { id: 'culture', label: 'Cultura' },
  { id: 'concert', label: 'Conciertos' },
  { id: 'festival', label: 'Festivales' },
  { id: 'fair', label: 'Ferias' },
  { id: 'exhibition', label: 'Exposiciones' },
  { id: 'family', label: 'Familiar' },
]

export default function Events({ token, province = '', canton = '', search = '' }) {
  const [category, setCategory] = useState('')
  const [freeOnly, setFreeOnly] = useState(false)
  const [familyOnly, setFamilyOnly] = useState(false)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const listTopRef = useRef(null)
  const gridRef = useRef(null)
  const eventsPageSize = useGridPageSize(gridRef, MAX_EVENTS_PER_PAGE, 9, data?.events?.length ?? 0)

  useEffect(() => {
    if (!token) return
    const params = new URLSearchParams()
    if (province) params.set('province', province)
    if (canton) params.set('canton', String(canton))
    if (category) params.set('category', category)
    if (freeOnly) params.set('freeOnly', 'true')
    if (familyOnly) params.set('familyOnly', 'true')
    if (search) params.set('search', search)
    if (fromDate) params.set('fromDate', fromDate)
    if (toDate) params.set('toDate', toDate)

    const controller = new AbortController()
    api(`explore/events?${params}`, { token, signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setData(res)
          setPage(1)
          setError('')
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message || 'No se pudo consultar la agenda cultural.')
      })
    return () => controller.abort()
  }, [token, province, canton, category, freeOnly, familyOnly, search, fromDate, toDate])

  if (!token) {
    return (
      <section className="tn-page">
        <header className="tn-masthead">
          <div className="tn-masthead-copy">
            <div className="tn-kicker-row">
              <span className="tn-kicker"><Calendar size={13} /> Agenda Cultural</span>
            </div>
            <h2>Eventos y actividades en Costa Rica</h2>
            <p>Inicia sesión para consultar la cartelera viva del Ministerio de Cultura y Juventud y otras fuentes oficiales.</p>
          </div>
        </header>
      </section>
    )
  }

  return (
    <section className="tn-page" aria-label="Agenda turística y cultural">
      <header className="tn-masthead">
        <div className="tn-masthead-copy">
          <div className="tn-kicker-row">
            <span className="tn-kicker"><Sparkles size={13} /> Cartelera Viva · CR</span>
            {data?.sources?.mcj && (
              <span className="tn-folio-tag">MCJ: {data.sources.mcj.status}</span>
            )}
          </div>
          <h2>Agenda turística y cultural</h2>
          <p>
            Actividades verificadas del Ministerio de Cultura y Juventud, eventos familiares y ferias locales sincronizadas con tu ubicación seleccionada.
          </p>
        </div>

        <div className="tn-masthead-actions">
          <a
            href="https://agenda.mcj.go.cr/listado-eventos"
            target="_blank"
            rel="noopener noreferrer"
            className="tn-btn tn-btn-secondary"
          >
            Agenda oficial MCJ <ExternalLink size={14} />
          </a>
        </div>
      </header>

      <AgentCard agentId="eventos" token={token} compact />

      <section className="tn-card">
        <div className="tn-pill-strip" role="group" aria-label="Categorías de eventos">
          {EVENT_CATEGORIES.map((c) => (
            <button
              key={c.id || 'all'}
              type="button"
              className={`tn-pill ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="tn-field-grid" style={{ marginTop: 14, alignItems: 'end' }}>
          <label className="tn-field">
            Desde fecha
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </label>
          <label className="tn-field">
            Hasta fecha
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </label>
          <label className="p07-packing-item">
            <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} />
            <span>Solo entrada gratuita</span>
          </label>
          <label className="p07-packing-item">
            <input type="checkbox" checked={familyOnly} onChange={(e) => setFamilyOnly(e.target.checked)} />
            <span>Apto para toda la familia</span>
          </label>
        </div>
      </section>

      {error && <div className="tn-status-toast is-error">{error}</div>}

      {!data && !error && <div className="tn-empty">Consultando agenda oficial de eventos…</div>}

      {data && data.events?.length === 0 && (
        <div className="tn-empty">No se encontraron eventos próximos con los filtros seleccionados.</div>
      )}

      {data?.events?.length > 0 && (() => {
        const totalEvents = data.events.length
        const safePage = Math.min(page, Math.max(1, Math.ceil(totalEvents / eventsPageSize)))
        const paginatedEvents = data.events.slice(
          (safePage - 1) * eventsPageSize,
          safePage * eventsPageSize,
        )
        return (
          <>
            <div ref={listTopRef} />
            <div ref={gridRef} className="evt-grid">
              {paginatedEvents.map((ev) => (
                <article key={ev.slug || `${ev.title}-${ev.start_date}`} className="evt-card">
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span className="tn-badge tn-badge-lagoon">
                        <Calendar size={12} /> {ev.start_date}{ev.end_date && ev.end_date !== ev.start_date ? ` al ${ev.end_date}` : ''}
                      </span>
                      {ev.is_free === true && (
                        <span className="tn-badge tn-badge-ok"><Ticket size={12} /> Gratuito</span>
                      )}
                    </div>
                    <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-display)', fontSize: '1.08rem', color: 'var(--rutea-night)' }}>
                      {ev.title}
                    </h3>
                    <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: 'var(--rutea-forest-dark)', fontWeight: 600 }}>
                      <MapPin size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                      {ev.venue} {ev.province_slug ? `· ${ev.province_slug}` : ''}
                    </p>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--rutea-ink-muted)' }}>{ev.description}</p>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px dashed rgba(176,137,104,0.4)' }}>
                    <small style={{ fontSize: '0.76rem', color: 'rgba(23,63,74,0.68)' }}>
                      Fuente: {ev.source_name || 'MCJ'}
                    </small>
                    {ev.source_url && (
                      <a
                        href={ev.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tn-btn tn-btn-secondary"
                        style={{ padding: '5px 11px', fontSize: '0.78rem' }}
                      >
                        Detalles <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <Pagination
              currentPage={safePage}
              totalItems={totalEvents}
              pageSize={eventsPageSize}
              onPageChange={setPage}
              itemLabel="eventos"
              ariaLabel="Paginación de la agenda cultural"
              scrollTargetRef={listTopRef}
            />
          </>
        )
      })()}
    </section>
  )
}
