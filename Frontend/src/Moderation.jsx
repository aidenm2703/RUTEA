import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  EyeOff,
  FileWarning,
  MessageSquareWarning,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { api } from './services/api'
import { triggerDropletBurst } from './utils/burst'
import AgentAssistant from './AgentAssistant'

const QUEUE_FILTERS = [
  { id: 'all', label: 'Toda la mesa' },
  { id: 'reviews', label: 'Reseñas' },
  { id: 'community', label: 'Rutas y postales' },
  { id: 'corrections', label: 'Correcciones' },
  { id: 'claims', label: 'Negocios P11' },
]

export default function Moderation({ token, role }) {
  const [reviews, setReviews] = useState([])
  const [queue, setQueue] = useState({ routes: [], photos: [], corrections: [], claims: [] })
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [isError, setIsError] = useState(false)

  const notify = (msg, err = false) => {
    setStatus(msg)
    setIsError(err)
  }

  const loadQueue = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const [revRes, comRes] = await Promise.all([
        api('reviews/moderation', { token }),
        api('community/moderation', { token }),
      ])
      setReviews(revRes?.reviews ?? [])
      setQueue({
        routes: comRes?.routes ?? [],
        photos: comRes?.photos ?? [],
        corrections: comRes?.corrections ?? [],
        claims: comRes?.claims ?? [],
      })
    } catch (err) {
      notify(err.message || 'No se pudo cargar la mesa de revisión.', true)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    Promise.all([
      api('reviews/moderation', { token }),
      api('community/moderation', { token }),
    ])
      .then(([revRes, comRes]) => {
        if (cancelled) return
        setReviews(revRes?.reviews ?? [])
        setQueue({
          routes: comRes?.routes ?? [],
          photos: comRes?.photos ?? [],
          corrections: comRes?.corrections ?? [],
          claims: comRes?.claims ?? [],
        })
      })
      .catch((err) => {
        if (!cancelled) notify(err.message || 'No se pudo cargar la mesa de revisión.', true)
      })
    return () => { cancelled = true }
  }, [token])

  async function decideReview(id, nextStatus, event) {
    if (!token) return
    try {
      await api(`reviews/${id}`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
      })
      triggerDropletBurst(event?.currentTarget, nextStatus === 'aprobada' ? 'nature' : 'compare', { count: 12 })
      setReviews((prev) => prev.filter((r) => r.id !== id))
      notify(nextStatus === 'aprobada' ? 'Reseña aprobada y publicada.' : 'Reseña ocultada del catálogo.')
    } catch (err) {
      notify(err.message || 'No se pudo aplicar la decisión.', true)
    }
  }

  async function decideCommunity(kind, id, nextStatus, event) {
    if (!token) return
    try {
      await api(`community/moderation/${kind}/${id}`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
      })
      triggerDropletBurst(event?.currentTarget, nextStatus === 'aprobada' ? 'stamp' : 'compare', { count: 12 })
      const keyMap = { route: 'routes', photo: 'photos', correction: 'corrections', claim: 'claims' }
      const listKey = keyMap[kind]
      setQueue((prev) => ({
        ...prev,
        [listKey]: prev[listKey].filter((item) => item.id !== id),
      }))
      notify(`Elemento actualizado como "${nextStatus}".`)
    } catch (err) {
      notify(err.message || 'No se pudo resolver el elemento.', true)
    }
  }

  const counts = useMemo(() => ({
    reviews: reviews.length,
    community: queue.routes.length + queue.photos.length,
    corrections: queue.corrections.length,
    claims: queue.claims.length,
  }), [reviews.length, queue])

  const totalPending = counts.reviews + counts.community + counts.corrections + counts.claims

  return (
    <section className="tn-page" aria-label="Mesa de revisión y moderación P09">
      <header className="tn-masthead">
        <div className="tn-masthead-copy">
          <div className="tn-kicker-row">
            <span className="tn-kicker"><ShieldCheck size={13} /> Gobernanza Humana · P09</span>
            <span className="tn-folio-tag">{totalPending} pendiente(s) en mesa</span>
          </div>
          <h2>Mesa de revisión y moderación</h2>
          <p>
            Supervisa reseñas reportadas, rutas comunitarias, postales públicas, correcciones de accesibilidad y acreditaciones comerciales con apoyo de notas IA.
          </p>
        </div>

        <div className="tn-masthead-actions">
          <button type="button" className="tn-btn tn-btn-secondary" onClick={loadQueue} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'rutea-spin-fast' : ''} /> {loading ? 'Actualizando…' : 'Actualizar cola'}
          </button>
        </div>
      </header>

      {status && (
        <div role="status" className={`tn-status-toast ${isError ? 'is-error' : ''}`}>
          {status}
        </div>
      )}

      {/* 4 KPI Folios P09 */}
      <div className="mod-kpi-grid">
        <article className="mod-kpi-folio">
          <small>FOLIO #REV-01</small>
          <strong>{counts.reviews}</strong>
          <span>Reseñas y reportes</span>
        </article>
        <article className="mod-kpi-folio">
          <small>FOLIO #COM-02</small>
          <strong>{counts.community}</strong>
          <span>Rutas y postales públicas</span>
        </article>
        <article className="mod-kpi-folio">
          <small>FOLIO #COR-03</small>
          <strong>{counts.corrections}</strong>
          <span>Correcciones factuales</span>
        </article>
        <article className="mod-kpi-folio">
          <small>FOLIO #NEG-04</small>
          <strong>{counts.claims}</strong>
          <span>Reclamos de negocio P11</span>
        </article>
      </div>

      {/* Filtros de mesa */}
      <div className="tn-pill-strip" role="group" aria-label="Filtrar cola de revisión">
        {QUEUE_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`tn-pill ${filter === item.id ? 'active' : ''}`}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mod-grid">
        {/* Columna izquierda: Reseñas y reportes */}
        {(filter === 'all' || filter === 'reviews') && (
          <section className="tn-card" aria-label="Cola de reseñas">
            <div className="tn-section-head">
              <h3><MessageSquareWarning size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Reseñas por validar</h3>
              <span className="tn-badge tn-badge-warn">{reviews.length}</span>
            </div>

            {reviews.length === 0 ? (
              <div className="tn-empty">Mesa de reseñas al día. Sin pendientes ni reportes activos.</div>
            ) : (
              <div className="mod-queue-list">
                {reviews.map((rev) => (
                  <article key={rev.id} className="mod-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ color: 'var(--rutea-night)' }}>{rev.place_slug}</strong>
                      <span className="tn-badge tn-badge-earth">{'★'.repeat(rev.rating || 0)} ({rev.rating}/5)</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.9rem' }}>{rev.comment}</p>
                    {Array.isArray(rev.reports) && rev.reports.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {rev.reports.map((reason, idx) => (
                          <span key={idx} className="tn-badge tn-badge-warn">
                            <AlertCircle size={12} /> Reporte: {reason}
                          </span>
                        ))}
                      </div>
                    )}
                    {rev.moderation_note && (
                      <div className="mod-ai-note">
                        <strong><Sparkles size={13} style={{ verticalAlign: '-2px' }} /> Nota Gemini:</strong> {rev.moderation_note}
                      </div>
                    )}
                    <AgentAssistant agentId="moderacion" role={role} token={token} compact title="Revisar esta reseña" context={{ lugar: rev.place_slug, calificación: rev.rating, texto: rev.comment, reportes: rev.reports }} />
                    <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                      <button type="button" className="tn-btn tn-btn-primary" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideReview(rev.id, 'aprobada', e)}>
                        <CheckCircle2 size={14} /> Aprobar
                      </button>
                      <button type="button" className="tn-btn tn-btn-terracotta" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideReview(rev.id, 'oculta', e)}>
                        <EyeOff size={14} /> Ocultar
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Columna derecha: Rutas, postales, correcciones y negocios P11 */}
        {(filter === 'all' || filter !== 'reviews') && (
          <section className="tn-card" aria-label="Aportes comunitarios y reclamos">
            <div className="tn-section-head">
              <h3><Building2 size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Aportes, correcciones y P11</h3>
              <span className="tn-badge tn-badge-lagoon">{counts.community + counts.corrections + counts.claims}</span>
            </div>

            {counts.community + counts.corrections + counts.claims === 0 ? (
              <div className="tn-empty">No hay aportes comunitarios ni solicitudes de negocio pendientes.</div>
            ) : (
              <div className="mod-queue-list">
                {(filter === 'all' || filter === 'community') && queue.routes.map((r) => (
                  <article key={r.id} className="mod-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="tn-badge tn-badge-lagoon">Ruta compartida</span>
                      <small>{r.author_name}</small>
                    </div>
                    <strong>{r.title}</strong>
                    <p style={{ margin: 0, fontSize: '0.88rem' }}>{r.summary}</p>
                    {r.moderation_note && (
                      <div className="mod-ai-note"><strong>Nota Gemini:</strong> {r.moderation_note}</div>
                    )}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="tn-btn tn-btn-primary" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideCommunity('route', r.id, 'aprobada', e)}>
                        Aprobar ruta
                      </button>
                      <button type="button" className="tn-btn tn-btn-terracotta" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideCommunity('route', r.id, 'oculta', e)}>
                        Ocultar
                      </button>
                    </div>
                  </article>
                ))}

                {(filter === 'all' || filter === 'community') && queue.photos.map((ph) => (
                  <article key={ph.id} className="mod-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="tn-badge tn-badge-ok">Postal pública</span>
                      <small>{ph.place_name} · {ph.author_name}</small>
                    </div>
                    {ph.image_url && (
                      <img src={ph.image_url} alt={ph.caption} style={{ width: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 10 }} />
                    )}
                    <p style={{ margin: 0, fontSize: '0.88rem' }}>{ph.caption}</p>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="tn-btn tn-btn-primary" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideCommunity('photo', ph.id, 'aprobada', e)}>
                        Publicar
                      </button>
                      <button type="button" className="tn-btn tn-btn-terracotta" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideCommunity('photo', ph.id, 'oculta', e)}>
                        Ocultar
                      </button>
                    </div>
                  </article>
                ))}

                {(filter === 'all' || filter === 'corrections') && queue.corrections.map((c) => (
                  <article key={c.id} className="mod-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="tn-badge tn-badge-earth"><FileWarning size={12} /> Corrección · {c.field_area}</span>
                      <strong>{c.place_name}</strong>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.88rem' }}>{c.details}</p>
                    {c.source_url && (
                      <a href={c.source_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.78rem' }}>
                        Fuente adjunta ↗
                      </a>
                    )}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="tn-btn tn-btn-primary" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideCommunity('correction', c.id, 'aprobada', e)}>
                        Aceptar
                      </button>
                      <button type="button" className="tn-btn tn-btn-terracotta" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideCommunity('correction', c.id, 'rechazada', e)}>
                        Rechazar
                      </button>
                    </div>
                  </article>
                ))}

                {(filter === 'all' || filter === 'claims') && queue.claims.map((cl) => (
                  <article key={cl.id} className="mod-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="tn-badge tn-badge-lagoon">Reclamo negocio P11</span>
                      <small>Cédula {cl.business_legal_id}</small>
                    </div>
                    <strong>{cl.place_name} · {cl.requester_name}</strong>
                    <p style={{ margin: 0, fontSize: '0.88rem' }}>{cl.contact_note}</p>
                    {cl.proposed_hours && <small>Horario propuesto: {cl.proposed_hours}</small>}
                    {cl.proposed_website && (
                      <a href={cl.proposed_website} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.78rem' }}>
                        {cl.proposed_website} ↗
                      </a>
                    )}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="tn-btn tn-btn-primary" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideCommunity('claim', cl.id, 'aprobada', e)}>
                        Acreditar ficha
                      </button>
                      <button type="button" className="tn-btn tn-btn-terracotta" style={{ padding: '6px 12px' }}
                        onClick={(e) => decideCommunity('claim', cl.id, 'rechazada', e)}>
                        Rechazar
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Pie de rúbricas éticas P09 */}
      <footer className="mod-rubrics" aria-label="Rúbricas éticas de revisión">
        <div className="mod-rubric-item">
          <strong>1. Honestidad Ley 7600</strong>
          <p>Nunca aprobar afirmaciones de accesibilidad sin verificación documental o evidencia clara.</p>
        </div>
        <div className="mod-rubric-item">
          <strong>2. Privacidad Ley 8968</strong>
          <p>Ocultar teléfonos personales, correos privados o datos de menores antes de publicar aportes.</p>
        </div>
        <div className="mod-rubric-item">
          <strong>3. Criterio humano final</strong>
          <p>Gemini clasifica de apoyo; toda aprobación o rechazo definitivo recae en moderación humana.</p>
        </div>
      </footer>
    </section>
  )
}
