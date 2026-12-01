import { useState } from 'react'
import { api } from './services/api'
import { GoogleReviews } from './GooglePlaces'

export function RecommendationReason({ place }) {
  return <p>{place.visitors} viajeros · {place.favorites} favoritos · {place.reviews} reseñas aprobadas · fuente oficial verificada</p>
}

export default function PlaceReviews({ place, token }) {
  const [data, setData] = useState(null)
  const [google, setGoogle] = useState(null)
  const [googleError, setGoogleError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const endpoint = `reviews/places/${encodeURIComponent(place.slug)}`
  const refresh = async () => setData(await api(endpoint, { token }))
  async function run(action) {
    setMessage('')
    setBusy(true)
    try { await action() }
    catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }

  async function loadGoogle() {
    setGoogleError('')
    setBusy(true)
    try {
      const result = await api(`google-places/${encodeURIComponent(place.google_place_id)}`, { token })
      setGoogle(result.place)
    } catch (error) { setGoogleError(error.message) }
    finally { setBusy(false) }
  }

  return <details onToggle={(event) => {
    if (event.currentTarget.open && !busy) run(refresh)
  }}>
    <summary>Opiniones y favoritos</summary>
    <section className="rutea-opinions">
      <h4>En RUTEA</h4>
      {data?.recommendation && <><strong>Recomendado por RUTEA</strong><RecommendationReason place={data.recommendation} /></>}
      {data && <>
        <button className="secondary" disabled={busy} onClick={() => run(async () => {
          await api(`${endpoint}/favorite`, { token, method: 'PUT', body: { favorite: !data.favorite } })
          await refresh()
        })}>{data.favorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}</button>
        {data.reviews.length === 0 && <p>Aún no hay opiniones publicadas.</p>}
        {data.reviews.map((review) => <article key={review.id}>
          <strong>{review.display_name} · {review.rating} / 5</strong>
          <p>{review.comment}</p>
          <form onSubmit={(event) => {
            event.preventDefault()
            const reason = new FormData(event.currentTarget).get('reason')
            run(async () => {
              await api(`reviews/${review.id}/report`, { token, method: 'POST', body: { reason } })
              setMessage('Reporte enviado.')
            })
          }}>
            <label>Motivo del reporte <select name="reason"><option value="spam">Spam</option><option value="ofensa">Ofensa</option><option value="publicidad">Publicidad</option><option value="otro">Otro</option></select></label>
            <button className="secondary" disabled={busy}>Reportar opinión</button>
          </form>
        </article>)}
        {data.own_status ? <p>Estado de tu opinión: {data.own_status}.</p> : data.visited ? <form onSubmit={(event) => {
          event.preventDefault()
          const { rating, comment } = Object.fromEntries(new FormData(event.currentTarget))
          run(async () => {
            await api(endpoint, { token, method: 'POST', body: { rating: Number(rating), comment } })
            await refresh()
          })
        }}>
          <label>Estrellas <select name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Tu opinión <textarea name="comment" minLength={3} maxLength={1500} required /></label>
          <button className="secondary" disabled={busy}>Enviar a revisión</button>
        </form> : <p>Registra una visita a este lugar para publicar una opinión.</p>}
      </>}
      {busy && <p role="status">Cargando…</p>}
      {message && <p role="status">{message}</p>}
    </section>
    {google ? <GoogleReviews place={google} /> : <section className="google-opinions">
      <h4>En Google</h4>
      {place.google_place_id ? <button className="secondary" disabled={busy} onClick={loadGoogle}>Ver opiniones de Google Maps</button> : <p>Desconocido</p>}
      {googleError && <p role="alert">{googleError}</p>}
    </section>}
  </details>
}
