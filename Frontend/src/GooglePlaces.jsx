import { useEffect, useRef, useState } from 'react'
import { Globe, MapPin, Star } from 'lucide-react'
import Action from './Action'
import PlacePhotos from './PlacePhotos'
import { api } from './services/api'
import { googlePriceLabels } from './utils/catalog-filters'

function Credit({ author }) {
  const name = author?.displayName
  if (!name) return null
  return author.uri?.startsWith('https://')
    ? <a href={author.uri} target="_blank" rel="noreferrer">{name}</a>
    : name
}

function GooglePhoto({ photo, name, onFailure }) {
  const [failed, setFailed] = useState(false)
  if (!photo || failed) {
    return (
      <div style={{
        height: 120,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#F5EBDD',
        color: 'rgba(23,63,74,0.62)',
        fontSize: '0.82rem',
        fontWeight: 600,
      }}>
        Sin foto disponible
      </div>
    )
  }
  return (
    <figure className="google-photo">
      <img
        src={photo.url}
        alt={name ?? 'Foto del lugar'}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          setFailed(true)
          onFailure()
        }}
      />
      <figcaption>
        {Boolean(photo.authors.length) && (
          <>
            Foto de {photo.authors.map((author, index) => (
              <span key={author.uri ?? index}>{index > 0 && ', '}<Credit author={author} /></span>
            ))} ·{' '}
          </>
        )}
        <span translate="no">Google Maps</span>
      </figcaption>
    </figure>
  )
}

function Rating({ place }) {
  if (place.rating == null) return null
  return (
    <p className="result-rating" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem' }}>
      <Star size={14} fill="#B85C38" color="#B85C38" aria-hidden="true" />
      <strong>{place.rating.toLocaleString('es-CR')}</strong>
      {place.userRatingCount != null && (
        <span style={{ color: 'rgba(23,63,74,0.68)' }}>
          ({place.userRatingCount.toLocaleString('es-CR')} valoraciones)
        </span>
      )}
    </p>
  )
}

function formatPrice(money) {
  if (!/^[A-Z]{3}$/.test(money?.currencyCode ?? '')) return null
  const value = Number(money.units ?? 0) + (money.nanos ?? 0) / 1e9
  if (!Number.isFinite(value)) return null
  return new Intl.NumberFormat('es-CR', { style: 'currency', currency: money.currencyCode }).format(value)
}

function PriceAndHours({ place }) {
  const start = formatPrice(place.priceRange?.startPrice)
  const end = formatPrice(place.priceRange?.endPrice)
  const band = googlePriceLabels[place.priceLevel]
  if (!start && !end && !band && place.currentOpeningHours?.openNow == null) return null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {(start || end || band) && (
        <span className="tn-badge tn-badge-earth">
          {start && end ? `${start}–${end}` : start ? `Desde ${start}` : end ? `Hasta ${end}` : band}
        </span>
      )}
      {place.currentOpeningHours?.openNow != null && (
        <span className={`tn-badge ${place.currentOpeningHours.openNow ? 'tn-badge-ok' : 'tn-badge-warn'}`}>
          {place.currentOpeningHours.openNow ? 'Abierto ahora' : 'Cerrado ahora'}
        </span>
      )}
    </div>
  )
}

function recommendation(place) {
  if (place.rating == null) return -1
  const count = place.userRatingCount ?? 1
  return (place.rating * count + 4.2 * 25) / (count + 25)
}

function orderPlaces(places, order) {
  if (!places || !order) return places
  const score = order === 'rating' ? (place) => place.rating ?? -1
    : order === 'reviews' ? (place) => place.userRatingCount ?? -1 : recommendation
  return [...places].sort((a, b) => score(b) - score(a))
}

function Attributions({ place }) {
  return place.attributions?.map(({ provider, providerUri }) => (
    <p className="google-attribution" style={{ margin: 0, fontSize: '0.75rem' }} key={provider}>
      <Credit author={{ displayName: provider, uri: providerUri }} />
    </p>
  ))
}

export default function GooglePlaces({ query, token, hasLocalFilters, minRating, priceLevel, withPhotos, openNow, order, onRemovePhotoFilter }) {
  const [places, setPlaces] = useState(null)
  const [photoReferences, setPhotoReferences] = useState(null)
  const [photoLookupFailed, setPhotoLookupFailed] = useState(false)
  const [brokenPhotos, setBrokenPhotos] = useState(() => new Set())
  const [details, setDetails] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const detailPanel = useRef(null)

  useEffect(() => {
    if (!details || !detailPanel.current) return
    detailPanel.current.scrollIntoView({ block: 'nearest' })
    detailPanel.current.focus({ preventScroll: true })
  }, [details])

  useEffect(() => {
    const controller = new AbortController()
    const delay = setTimeout(async () => {
      try {
        const result = await api('google-places/search', {
          token,
          signal: controller.signal,
          method: 'POST',
          body: {
            query,
            minRating: minRating ? Number(minRating) : null,
            priceLevel: priceLevel || null,
            openNow,
            checkDetailPhotos: withPhotos,
          },
        })
        if (!controller.signal.aborted) {
          setPlaces(result.places)
          setPhotoReferences(result.photoReferences ?? null)
          setPhotoLookupFailed(Boolean(result.photoLookupFailed))
          setBrokenPhotos(new Set())
        }
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message)
      }
    }, 750)
    return () => {
      clearTimeout(delay)
      controller.abort()
    }
  }, [query, token, retry, minRating, priceLevel, openNow, withPhotos])

  const visiblePlaces = withPhotos ? places?.filter((place) => place.photo && !brokenPhotos.has(place.id)) : places
  const matchesWithoutPhotos = withPhotos ? places?.filter((place) => !place.photo || brokenPhotos.has(place.id)) : []

  async function openDetails(id) {
    setBusy(true)
    setDetails(null)
    setError('')
    try {
      setDetails(await api(`google-places/${encodeURIComponent(id)}`, { token }))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="tn-card exp-sub-shell" aria-labelledby="google-places-title">
      <div className="tn-section-head">
        <div>
          <span className="tn-kicker" style={{ marginBottom: 6 }}>
            <Globe size={13} /> Fuente Externa en Vivo
          </span>
          <h2 id="google-places-title" style={{ margin: 0, fontFamily: 'var(--font-display)', color: 'var(--rutea-night)' }}>
            Resultados ampliados en Google Maps
          </h2>
        </div>
        <span className="tn-badge tn-badge-lagoon" translate="no">Google Maps Places</span>
      </div>
      <p style={{ margin: '0 0 10px', fontSize: '0.85rem' }}>
        ¿No aparece una ficha? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer">Buscar “{query}” directamente en Google Maps</a>.
      </p>

      {hasLocalFilters && (
        <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: 'var(--rutea-ink-muted)' }}>
          Los filtros de admisión, servicios, accesibilidad Ley 7600 y menús verificados se aplican al catálogo principal de RUTEA.
        </p>
      )}
      {order === 'recommended' && (
        <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: 'var(--rutea-ink-muted)' }}>
          Orden ponderado según calificación y número de valoraciones.
        </p>
      )}

      {((!places && !error) || busy) && <div className="tn-status-toast">Consultando lugares en tiempo real…</div>}

      {error && (
        <div role="alert" className="tn-status-toast is-error">
          <p style={{ margin: 0 }}>{error}</p>
          {!places && (
            <button
              type="button"
              className="tn-btn tn-btn-secondary"
              style={{ marginTop: 8 }}
              onClick={() => { setError(''); setRetry((value) => value + 1) }}
            >
              Reintentar
            </button>
          )}
        </div>
      )}

      {places?.length === 0 && <div className="tn-empty">Google Maps no encontró resultados para esta búsqueda.</div>}

      {withPhotos && Boolean(places?.length) && visiblePlaces.length === 0 && (
        <div className="tn-empty">
          <p style={{ margin: '0 0 10px' }}>
            Google Maps encontró {places.length === 1 ? '1 lugar' : `${places.length} lugares`}.{' '}
            {photoLookupFailed || photoReferences > 0
              ? 'No pudimos cargar sus fotos en este momento.'
              : photoReferences === 0
                ? 'Google no proporcionó fotos para estos resultados.'
                : 'No hay fotos disponibles para estos resultados.'}
          </p>
          <button type="button" className="tn-btn tn-btn-secondary" onClick={onRemovePhotoFilter}>
            Mostrar también lugares sin foto
          </button>
        </div>
      )}

      {Boolean(visiblePlaces?.length) && (
        <ul className="exp-google-grid">
          {orderPlaces(visiblePlaces, order).map((place) => (
            <li className="exp-google-card" key={place.id}>
              <GooglePhoto
                key={place.photo?.url}
                photo={place.photo}
                name={place.displayName?.text}
                onFailure={() => setBrokenPhotos((previous) => new Set([...previous, place.id]))}
              />
              <div className="exp-google-body">
                <h3>{place.displayName?.text}</h3>
                <Rating place={place} />
                {place.formattedAddress && (
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--rutea-ink-muted)', display: 'flex', gap: 5 }}>
                    <MapPin size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <span>{place.formattedAddress}</span>
                  </p>
                )}
                <PriceAndHours place={place} />
                <Attributions place={place} />
                <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                  <Action
                    aria-label={`Ver ficha de ${place.displayName?.text ?? 'este lugar'}`}
                    disabled={busy}
                    onClick={() => openDetails(place.id)}
                  >
                    Ver ficha
                  </Action>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {Boolean(matchesWithoutPhotos?.length) && (
        <section className="tn-empty" aria-label="Coincidencias sin foto">
          <h3>Lugares encontrados sin foto disponible</h3>
          <p>El filtro de fotos sigue activo; estas coincidencias se muestran para que puedas abrirlas en el mapa.</p>
          <ul>{matchesWithoutPhotos.slice(0, 8).map((place) => <li key={place.id}>
            <strong>{place.displayName?.text}</strong>{place.formattedAddress && ` · ${place.formattedAddress}`} ·{' '}
            <a href={place.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.displayName?.text ?? ''} ${place.formattedAddress ?? ''}`)}`} target="_blank" rel="noopener noreferrer">Abrir en Google Maps</a>
          </li>)}</ul>
        </section>
      )}

      {details && (
        <div ref={detailPanel} tabIndex={-1}>
          <Details key={details.place.id} {...details} token={token} />
        </div>
      )}
    </section>
  )
}

function Details({ place, token }) {
  return (
    <article className="exp-google-detail" aria-label="Ficha de Google Maps">
      <h3 style={{ margin: '0 0 4px', fontFamily: 'var(--font-display)', color: 'var(--rutea-night)' }}>
        {place.displayName?.text}
      </h3>
      <p style={{ margin: '0 0 10px', fontSize: '0.9rem', color: 'var(--rutea-ink-muted)' }}>{place.formattedAddress}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 12 }}>
        <Rating place={place} />
        <PriceAndHours place={place} />
      </div>
      <PlacePhotos id={place.id} name={place.displayName?.text} token={token} />
      {Boolean(place.regularOpeningHours?.weekdayDescriptions?.length) && (
        <details style={{ margin: '10px 0' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Horarios de atención</summary>
          <ul>
            {place.regularOpeningHours.weekdayDescriptions.map((day) => <li key={day}>{day}</li>)}
          </ul>
        </details>
      )}
      <div className="place-actions" style={{ marginTop: 12 }}>
        {place.googleMapsUri && <Action kind="external" href={place.googleMapsUri}>Abrir en Google Maps</Action>}
        {(place.formattedAddress || place.displayName?.text) && (
          <Action kind="directions" destination={place.formattedAddress || place.displayName.text} placeId={place.id}>
            Cómo llegar
          </Action>
        )}
        {place.websiteUri && <Action kind="website" href={place.websiteUri}>Sitio del lugar</Action>}
        {place.nationalPhoneNumber && (
          <Action kind="phone" phone={place.nationalPhoneNumber}>Llamar al {place.nationalPhoneNumber}</Action>
        )}
      </div>
      <GoogleReviews place={place} />
      <Attributions place={place} />
    </article>
  )
}

export function GoogleReviews({ place }) {
  return (
    <section className="google-opinions" style={{ marginTop: 14 }}>
      <h4 style={{ margin: '0 0 4px' }}>Reseñas en Google Maps</h4>
      <Rating place={place} />
      {!place.reviews?.length && <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>Sin reseñas públicas disponibles.</p>}
      {Boolean(place.reviews?.length) && (
        <details style={{ marginTop: 6 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Leer reseñas destacadas</summary>
          <ul>
            {place.reviews.map((review, index) => (
              <li key={review.name ?? index}>
                <strong><Credit author={review.authorAttribution} /></strong> {review.rating != null && `· ${review.rating} / 5`}
                <p>{review.text?.text ?? review.originalText?.text}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
