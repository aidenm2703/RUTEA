import { useEffect, useState } from 'react'
import { api } from './services/api'

export default function Moderation({ token }) {
  const [reviews, setReviews] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    api('reviews/moderation', { token, signal: controller.signal }).then((data) => setReviews(data.reviews))
      .catch((error) => { if (!controller.signal.aborted) setError(error.message) })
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

  return <section className="panel"><h1>Moderación de opiniones</h1>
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
}
