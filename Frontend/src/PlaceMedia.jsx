import { useEffect, useRef, useState } from 'react'
import { api } from './services/api'
import { catalogPhoto } from './media'

// Client-side cache so cards and P04 detail sheet share fetched photos instantaneously
const photoCache = new Map()
const inflight = new Map()

function fetchPlacePhoto(place, canton, token) {
  const key = place.slug || place.name
  if (photoCache.has(key)) return Promise.resolve(photoCache.get(key))
  if (inflight.has(key)) return inflight.get(key)

  const params = new URLSearchParams({
    slug: place.slug || '',
    name: place.name || '',
    province: place.province || '',
    canton: canton || '',
    category: place.category || '',
  })

  const promise = api(`explore/place-photo?${params.toString()}`, { token })
    .then((res) => {
      const result = res?.photo ?? null
      photoCache.set(key, result)
      return result
    })
    .catch(() => null)
    .finally(() => {
      inflight.delete(key)
    })

  inflight.set(key, promise)
  return promise
}

export default function PlaceMedia({ place, canton, token, variant = 'card' }) {
  const curated = catalogPhoto(place.slug)
  const cacheKey = place.slug || place.name
  const containerRef = useRef(null)
  const [visible, setVisible] = useState(variant === 'hero' || photoCache.has(cacheKey))
  const [remote, setRemote] = useState(() => (photoCache.has(cacheKey) ? photoCache.get(cacheKey) : undefined))
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    if (curated || visible) return undefined
    const node = containerRef.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      const id = window.setTimeout(() => setVisible(true), 0)
      return () => window.clearTimeout(id)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '220px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [curated, visible])

  useEffect(() => {
    if (curated || !visible || !token || remote !== undefined) return undefined
    let active = true
    fetchPlacePhoto(place, canton, token).then((photo) => {
      if (active) setRemote(photo)
    })
    return () => { active = false }
  }, [curated, visible, token, remote, place, canton])

  if (curated) {
    if (variant === 'hero') {
      return <img src={curated.src} alt={curated.title} className="p04-media-img" />
    }
    return (
      <figure className="place-photo catalog-photo">
        <img src={curated.src} alt={curated.title} loading="lazy" className="p04-media-img" />
        <figcaption>
          <a href={curated.source} target="_blank" rel="noopener noreferrer">{curated.author}</a>
          {' · '}
          <a href={curated.license} target="_blank" rel="noopener noreferrer">Licencia</a>
        </figcaption>
      </figure>
    )
  }

  if (remote && !imgFailed) {
    const scopeNote = remote.scope === 'canton' && canton
      ? `Zona ${canton}`
      : remote.scope === 'province' && place.province
        ? `Ref. ${place.province}`
        : null
    if (variant === 'hero') {
      return (
        <img
          src={remote.url}
          alt={remote.title || place.name}
          referrerPolicy="no-referrer"
          className="p04-media-img"
          onError={() => setImgFailed(true)}
        />
      )
    }
    return (
      <figure className="place-photo catalog-photo">
        <img
          src={remote.url}
          alt={remote.title || place.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="p04-media-img"
          onError={() => setImgFailed(true)}
        />
        <figcaption>
          {scopeNote && <span>{scopeNote} · </span>}
          <a href={remote.sourceUrl} target="_blank" rel="noopener noreferrer">{remote.author}</a>
          {' · '}
          <span>{remote.license}</span>
        </figcaption>
      </figure>
    )
  }

  const loading = remote === undefined && Boolean(token)
  return (
    <div
      ref={containerRef}
      className={`p04-media-fallback ${loading ? 'p04-media-fallback--loading' : ''}`}
    >
      <span className="p04-placeholder-label">
        {loading ? `Cargando foto de ${canton || place.province || 'Costa Rica'}…` : `${place.province || 'Costa Rica'} · Ficha documental`}
      </span>
    </div>
  )
}
