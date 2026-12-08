import { useCallback, useEffect, useState } from 'react'
import { Award, Flag, Heart, MessageSquare, Send, Stamp, Star } from 'lucide-react'
import { api } from './services/api'
import RuteaLoader from './RuteaLoader'
import { GoogleReviews } from './GooglePlaces'
import { triggerDropletBurst } from './utils/burst'

export function RecommendationReason({ place }) {
  return <p>{place.visitors} viajeros · {place.favorites} favoritos · {place.reviews} reseñas aprobadas · fuente oficial verificada</p>
}

function StarsRow({ value }) {
  return (
    <span className="p04-stars-readonly" aria-label={`${value} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={13}
          fill={n <= value ? 'currentColor' : 'none'}
          className={n <= value ? 'is-filled' : ''}
          aria-hidden="true"
        />
      ))}
    </span>
  )
}

export default function PlaceReviews({ place, token, onVisit }) {
  const [data, setData] = useState(null)
  const [google, setGoogle] = useState(null)
  const [googleError, setGoogleError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [rating, setRating] = useState(5)
  const [hoverRating, setHoverRating] = useState(0)
  const [reportingId, setReportingId] = useState(null)

  const endpoint = `reviews/places/${encodeURIComponent(place.slug)}`

  const refresh = useCallback(async () => {
    const result = await api(endpoint, { token })
    setData(result)
  }, [endpoint, token])

  useEffect(() => {
    if (!token) return undefined
    let active = true
    api(endpoint, { token })
      .then((res) => { if (active) setData(res) })
      .catch((err) => { if (active) setMessage(err.message) })
    return () => { active = false }
  }, [endpoint, token])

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

  const isFavorite = Boolean(data?.favorite)
  const reviewCount = data?.reviews?.length ?? 0
  const activeStars = hoverRating || rating

  return (
    <div className="p04-reviews-box">
      <div className="p04-reviews-head">
        <h3>
          <MessageSquare size={18} aria-hidden="true" />
          Opiniones y favoritos
          {reviewCount > 0 && <span className="p04-reviews-count">{reviewCount}</span>}
        </h3>

        <button
          type="button"
          className={`p04-fav-btn ${isFavorite ? 'is-favorite' : ''}`}
          disabled={busy || !data}
          aria-pressed={isFavorite}
          onClick={(event) => {
            const origin = { clientX: event.clientX, clientY: event.clientY, currentTarget: event.currentTarget }
            const adding = !isFavorite
            run(async () => {
              await api(`${endpoint}/favorite`, { token, method: 'PUT', body: { favorite: adding } })
              await refresh()
              if (adding) triggerDropletBurst(origin, 'favorite', { count: 16, radius: 64 })
              setMessage(adding ? 'Lugar guardado en tus favoritos.' : 'Quitado de favoritos.')
            })
          }}
        >
          <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
          <span>{isFavorite ? 'En favoritos' : 'Guardar en favoritos'}</span>
        </button>
      </div>

      {data?.recommendation && (
        <div className="p04-rec-banner">
          <Award size={16} aria-hidden="true" />
          <div>
            <strong>Recomendado por la comunidad RUTEA</strong>
            <RecommendationReason place={data.recommendation} />
          </div>
        </div>
      )}

      {/* Write review section */}
      {data && (
        data.own_status ? (
          <p className="p04-review-notice">
            Estado de tu reseña: <strong>{data.own_status}</strong>.
          </p>
        ) : data.visited ? (
          <form
            className="p04-review-form"
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              const comment = new FormData(form).get('comment')
              run(async () => {
                await api(endpoint, { token, method: 'POST', body: { rating, comment } })
                await refresh()
                triggerDropletBurst(form.querySelector('button[type="submit"]') || form, 'star', { count: 16, radius: 62 })
                form.reset()
                setMessage('¡Gracias! Tu opinión fue enviada a revisión humana.')
              })
            }}
          >
            <div className="p04-star-picker-row">
              <span>Tu calificación</span>
              <div className="p04-star-picker" role="radiogroup" aria-label="Calificación en estrellas">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`p04-star-btn ${value <= activeStars ? 'is-active' : ''}`}
                    aria-label={`${value} ${value === 1 ? 'estrella' : 'estrellas'}`}
                    aria-pressed={rating === value}
                    onMouseEnter={() => setHoverRating(value)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={(event) => {
                      setRating(value)
                      triggerDropletBurst(event, 'star', { count: 8, radius: 34 })
                    }}
                  >
                    <Star size={19} fill={value <= activeStars ? 'currentColor' : 'none'} />
                  </button>
                ))}
                <small>{rating}/5</small>
              </div>
            </div>
            <textarea
              name="comment"
              minLength={3}
              maxLength={1500}
              rows={3}
              required
              placeholder="Contá qué te pareció tu visita, consejos útiles o accesibilidad…"
            />
            <button type="submit" className="p04-review-submit" disabled={busy}>
              <Send size={14} aria-hidden="true" /> Enviar reseña a revisión
            </button>
          </form>
        ) : (
          <div className="p04-visit-prompt">
            <p>Las reseñas en RUTEA son de viajeros reales. Registrá tu visita a este lugar para compartir tu experiencia.</p>
            {onVisit && (
              <button type="button" className="p04-visit-prompt-btn" onClick={onVisit}>
                <Stamp size={14} aria-hidden="true" /> Registrar visita para opinar
              </button>
            )}
          </div>
        )
      )}

      {/* Published community reviews */}
      {data && (
        <div className="p04-reviews-list">
          {data.reviews.length === 0 ? (
            <p className="p04-reviews-empty">Aún no hay opiniones publicadas para este lugar.</p>
          ) : (
            data.reviews.map((review) => (
              <article key={review.id} className="p04-review-item">
                <div className="p04-review-item-head">
                  <span className="p04-review-avatar" aria-hidden="true">
                    {String(review.display_name || 'V').slice(0, 1).toUpperCase()}
                  </span>
                  <div className="p04-review-author">
                    <strong>{review.display_name}</strong>
                    <StarsRow value={review.rating} />
                  </div>
                  <button
                    type="button"
                    className="p04-report-toggle"
                    aria-label="Reportar opinión"
                    title="Reportar opinión"
                    onClick={() => setReportingId((curr) => (curr === review.id ? null : review.id))}
                  >
                    <Flag size={13} />
                  </button>
                </div>
                <p className="p04-review-body">{review.comment}</p>
                {reportingId === review.id && (
                  <form
                    className="p04-report-inline"
                    onSubmit={(event) => {
                      event.preventDefault()
                      const reason = new FormData(event.currentTarget).get('reason')
                      run(async () => {
                        await api(`reviews/${review.id}/report`, { token, method: 'POST', body: { reason } })
                        setReportingId(null)
                        setMessage('Reporte enviado a moderación.')
                      })
                    }}
                  >
                    <select name="reason" aria-label="Motivo del reporte">
                      <option value="spam">Spam</option>
                      <option value="ofensa">Ofensa</option>
                      <option value="publicidad">Publicidad</option>
                      <option value="otro">Otro</option>
                    </select>
                    <button type="submit" className="secondary" disabled={busy}>Reportar</button>
                  </form>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {busy && <RuteaLoader variant="inline" title="Actualizando reseñas…" />}
      {message && <p className="p04-reviews-status" role="status">{message}</p>}

      {/* Google Maps optional opinions */}
      <div className="p04-google-reviews-foot">
        {google ? (
          <GoogleReviews place={google} />
        ) : place.google_place_id ? (
          <button type="button" className="p04-google-btn" disabled={busy} onClick={loadGoogle}>
            Ver opiniones en Google Maps
          </button>
        ) : (
          <small className="p04-google-unlinked">Sin opiniones enlazadas en Google Maps.</small>
        )}
        {googleError && <p className="p04-reviews-error" role="alert">{googleError}</p>}
      </div>
    </div>
  )
}
