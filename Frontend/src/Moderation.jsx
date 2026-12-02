import { useEffect, useState } from 'react'
import { api } from './services/api'

export default function Moderation({ token }) {
  const [reviews, setReviews] = useState([])
  const [communityQueue, setCommunityQueue] = useState({ routes: [], photos: [], corrections: [], claims: [] })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      api('reviews/moderation', { token, signal: controller.signal }),
      api('community/moderation', { token, signal: controller.signal }).catch(() => ({ routes: [], photos: [], corrections: [], claims: [] })),
    ])
      .then(([revData, comData]) => {
        setReviews(revData.reviews)
        setCommunityQueue(comData)
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message) })
      .finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [token])

  async function decide(id, status) {
    setBusy(true)
    setError('')
    try {
      await api(`reviews/${id}`, { token, method: 'PATCH', body: { status } })
      setReviews((items) => items.filter((item) => item.id !== id))
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  async function decideCommunity(kind, id, status, key) {
    setBusy(true)
    setError('')
    try {
      await api(`community/moderation/${kind}/${id}`, { token, method: 'PATCH', body: { status } })
      setCommunityQueue((prev) => ({ ...prev, [key]: prev[key].filter((item) => item.id !== id) }))
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  return <>
    <section className="panel"><h1>Moderación de opiniones</h1>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Cargando…</p>}
      {!busy && !error && !reviews.length && <p>No hay opiniones pendientes.</p>}
      {reviews.map((review) => <article className="rutea-opinions" key={review.id}>
        <h2>{review.place_slug}</h2>
        <p>{review.rating} / 5 · {review.status}</p>
        <p>{review.comment}</p>
        <p><strong>Sugerencia de Gemini</strong> {review.moderation_note ?? 'Desconocido'}</p>
        {Boolean(review.reports.length) && <p>Reportes: {review.reports.join(', ')}</p>}
        <button className="secondary" disabled={busy} onClick={() => decide(review.id, 'aprobada')}>Aprobar</button>{' '}
        <button className="secondary" disabled={busy} onClick={() => decide(review.id, 'oculta')}>Ocultar</button>
      </article>)}
    </section>

    <section className="panel"><h2>Moderación de comunidad, correcciones y negocios</h2>
      {communityQueue.routes.map((r) => <article key={r.id} className="rutea-opinions">
        <h3>Ruta: {r.title}</h3>
        <p>{r.summary} · Por {r.author_name}</p>
        {r.moderation_note && <p><strong>Sugerencia IA:</strong> {r.moderation_note}</p>}
        <button className="secondary" disabled={busy} onClick={() => decideCommunity('route', r.id, 'aprobada', 'routes')}>Aprobar</button>{' '}
        <button className="secondary" disabled={busy} onClick={() => decideCommunity('route', r.id, 'oculta', 'routes')}>Ocultar</button>
      </article>)}
      {communityQueue.photos.map((ph) => <article key={ph.id} className="rutea-opinions">
        <h3>Foto pública: {ph.place_name}</h3>
        <p>{ph.caption} · Por {ph.author_name}</p>
        <button className="secondary" disabled={busy} onClick={() => decideCommunity('photo', ph.id, 'aprobada', 'photos')}>Aprobar</button>{' '}
        <button className="secondary" disabled={busy} onClick={() => decideCommunity('photo', ph.id, 'oculta', 'photos')}>Ocultar</button>
      </article>)}
      {communityQueue.corrections.map((c) => <article key={c.id} className="rutea-opinions">
        <h3>Corrección ({c.field_area}): {c.place_name}</h3>
        <p>{c.details}</p>
        <button className="secondary" disabled={busy} onClick={() => decideCommunity('correction', c.id, 'aprobada', 'corrections')}>Aprobar</button>{' '}
        <button className="secondary" disabled={busy} onClick={() => decideCommunity('correction', c.id, 'rechazada', 'corrections')}>Rechazar</button>
      </article>)}
      {communityQueue.claims.map((b) => <article key={b.id} className="rutea-opinions">
        <h3>Reclamo de negocio: {b.place_name}</h3>
        <p>ID: {b.business_legal_id} · {b.contact_note} · Por {b.requester_name}</p>
        <button className="secondary" disabled={busy} onClick={() => decideCommunity('claim', b.id, 'aprobada', 'claims')}>Aprobar</button>{' '}
        <button className="secondary" disabled={busy} onClick={() => decideCommunity('claim', b.id, 'rechazada', 'claims')}>Rechazar</button>
      </article>)}
      {!communityQueue.routes.length && !communityQueue.photos.length && !communityQueue.corrections.length && !communityQueue.claims.length && (
        <p>No hay rutas, fotos ni correcciones pendientes.</p>
      )}
    </section>
  </>
}
