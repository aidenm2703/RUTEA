import { useEffect, useMemo, useRef, useState } from 'react'
import { BedDouble, Camera, ChevronLeft, ChevronRight, Landmark, MapPin, Trees, Utensils } from 'lucide-react'
import { api } from './services/api'
import { catalogPhoto } from './media'

const PLACEHOLDER_URL = '/images/rutea-placeholder.jpg'

const CATEGORY_MARKERS = {
  nature: Trees,
  restaurant: Utensils,
  culture: Landmark,
  lodging: BedDouble,
}

// Client-side cache of exact-place photo arrays shared between PlaceCard and PlaceDetailSheet
const photoListCache = new Map()
const inflight = new Map()

function fetchExactPlacePhotos(place, token, { canton = '', maxWidthPx = 800 } = {}) {
  const key = `${place.slug || place.name}:${maxWidthPx}`
  if (photoListCache.has(key)) return Promise.resolve(photoListCache.get(key))
  if (inflight.has(key)) return inflight.get(key)

  const params = new URLSearchParams({
    v: 'exact4',
    slug: place.slug || '',
    name: place.name || '',
    province: place.province || '',
    ...(canton ? { canton } : {}),
    maxWidthPx: String(maxWidthPx),
    ...(place.google_place_id ? { googlePlaceId: place.google_place_id } : {}),
  })

  const timeoutPromise = new Promise((resolve) => {
    window.setTimeout(() => resolve([]), 6500)
  })

  const requestPromise = api(`explore/place-photo?${params.toString()}`, { token })
    .then((res) => {
      const list = Array.isArray(res?.photos) ? res.photos : (res?.photo ? [res.photo] : [])
      photoListCache.set(key, list)
      return list
    })
    .catch(() => [])
    .finally(() => {
      inflight.delete(key)
    })

  const promise = Promise.race([requestPromise, timeoutPromise])
  inflight.set(key, promise)
  return promise
}

export default function PlaceMedia({ place, canton = '', token, variant = 'card', onSuggestPhoto }) {
  const curated = catalogPhoto(place.slug)
  const directFirstUrl = place.photos?.[0]?.url || ''
  const maxWidthPx = variant === 'hero' ? 1200 : 800
  const cacheKey = `${place.slug || place.name}:${maxWidthPx}`
  const containerRef = useRef(null)
  const [visible, setVisible] = useState(variant === 'hero' || Boolean(directFirstUrl) || photoListCache.has(cacheKey))
  const [remoteList, setRemoteList] = useState(() => (photoListCache.has(cacheKey) ? photoListCache.get(cacheKey) : undefined))
  const [brokenUrls, setBrokenUrls] = useState(() => new Set())
  const [slide, setSlide] = useState(0)

  // Observe card visibility before querying backend so we don't fire offscreen requests
  useEffect(() => {
    if (visible) return undefined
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
  }, [visible])

  // Fetch exact-place photos: on cards when no curated/direct photo exists, and ALWAYS in hero to gather full gallery
  useEffect(() => {
    const shouldFetch = variant === 'hero' || (!curated && !directFirstUrl)
    if (!shouldFetch || !visible || !token || remoteList !== undefined) return undefined
    let active = true
    fetchExactPlacePhotos(place, token, { canton, maxWidthPx }).then((list) => {
      if (active) setRemoteList(list)
    })
    return () => { active = false }
  }, [variant, curated, directFirstUrl, visible, token, remoteList, place, canton, maxWidthPx])

  const allPhotos = useMemo(() => {
    const merged = []
    const seen = new Set()

    // 1. First photo directly attached to the place object (place.photos?.[0]?.url)
    for (const item of Array.isArray(place.photos) ? place.photos : []) {
      const url = item?.url
      if (!url || seen.has(url)) continue
      seen.add(url)
      merged.push({
        url,
        title: item.title || place.name,
        author: item.author || 'Google',
        license: item.license || 'Google',
        source: item.source || 'Google Places',
        sourceUrl: item.sourceUrl,
      })
    }

    // 2. Curated editorial photo
    if (curated?.src && !seen.has(curated.src)) {
      seen.add(curated.src)
      merged.push({
        url: curated.src,
        title: curated.title,
        author: curated.author,
        license: 'Licencia',
        licenseUrl: curated.license,
        sourceUrl: curated.source,
      })
    }

    // 3. Remote photos resolved by backend (Google Places / Wikimedia / Community)
    for (const item of remoteList ?? []) {
      if (!item?.url || seen.has(item.url)) continue
      seen.add(item.url)
      merged.push(item)
    }

    return merged.filter((item) => !brokenUrls.has(item.url))
  }, [place.photos, place.name, curated, remoteList, brokenUrls])

  const safeIndex = allPhotos.length ? slide % allPhotos.length : 0
  const current = allPhotos[safeIndex] ?? null
  const MarkerIcon = CATEGORY_MARKERS[place.category] || MapPin

  const handleImageError = (event, url) => {
    const img = event?.currentTarget
    if (img && !img.dataset.fallbackApplied && !url.endsWith(PLACEHOLDER_URL)) {
      img.dataset.fallbackApplied = '1'
      img.src = PLACEHOLDER_URL
    }
    setBrokenUrls((prev) => {
      const next = new Set(prev)
      next.add(url)
      return next
    })
  }

  const descriptiveAlt = current?.title
    ? `${current.title} — ${place.province || 'Costa Rica'}`
    : `Fotografía de ${place.name}${place.province ? ` en ${place.province}` : ''}, Costa Rica`

  // ---------- CARD VARIANT ----------
  if (variant === 'card') {
    if (current) {
      return (
        <figure ref={containerRef} className="place-photo catalog-photo">
          {allPhotos.length > 1 && (
            <span className="p04-photo-count-badge" title={`${allPhotos.length} fotografías reales en la ficha`}>
              <Camera size={11} aria-hidden="true" /> {allPhotos.length}
            </span>
          )}
          <img
            src={current.url ?? current.src}
            alt={descriptiveAlt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="p04-media-img"
            onError={(e) => handleImageError(e, current.url ?? current.src)}
          />
          <figcaption>
            {current.sourceUrl ? (
              <a href={current.sourceUrl} target="_blank" rel="noopener noreferrer">
                {current.author || 'Google'}
              </a>
            ) : (
              <span>{current.author || 'Google'}</span>
            )}
            {' · '}
            <span>{current.source === 'Google Places' ? 'Google' : current.license || 'Licencia'}</span>
            {current.placeUrl && <> · <a href={current.placeUrl} target="_blank" rel="noopener noreferrer">Ver en Google Maps</a></>}
          </figcaption>
        </figure>
      )
    }

    const loading = remoteList === undefined && Boolean(token)
    if (loading) {
      return (
        <div ref={containerRef} className="p04-media-fallback p04-media-fallback--loading">
          <MarkerIcon size={24} aria-hidden="true" />
          <span className="p04-placeholder-label">Cargando fotografía…</span>
        </div>
      )
    }

    return (
      <figure ref={containerRef} className="place-photo catalog-photo p04-placeholder-wrap">
        <img
          src={PLACEHOLDER_URL}
          alt={`Imagen de referencia de ${place.name} en Costa Rica`}
          loading="lazy"
          decoding="async"
          className="p04-media-img p04-placeholder-img"
        />
        <span className="p04-placeholder-badge">
          <MarkerIcon size={12} aria-hidden="true" /> Fotografía no disponible
        </span>
        {onSuggestPhoto && (
          <button type="button" className="p04-suggest-photo-btn" onClick={() => onSuggestPhoto(place)}>
            Sugerir una foto
          </button>
        )}
      </figure>
    )
  }

  // ---------- HERO GALLERY VARIANT (P04 Detail Sheet) ----------
  if (!current) {
    const loading = remoteList === undefined && Boolean(token)
    if (loading) {
      return (
        <div className="p04-gallery p04-gallery--reference p04-media-fallback p04-media-fallback--loading">
          <MarkerIcon size={32} aria-hidden="true" />
          <span className="p04-gallery-credit">Cargando fotografía…</span>
        </div>
      )
    }

    return (
      <div className="p04-gallery p04-placeholder-wrap">
        <img
          src={PLACEHOLDER_URL}
          alt={`Imagen de referencia de ${place.name} en Costa Rica`}
          loading="lazy"
          decoding="async"
          className="p04-media-img p04-gallery-img p04-placeholder-img"
        />
        <span className="p04-gallery-credit">Fotografía no disponible</span>
        {onSuggestPhoto && (
          <button type="button" className="p04-suggest-photo-btn" onClick={() => onSuggestPhoto(place)}>
            Sugerir una foto
          </button>
        )}
      </div>
    )
  }

  const hasMultiple = allPhotos.length > 1
  const prev = () => setSlide((idx) => (idx - 1 + allPhotos.length) % allPhotos.length)
  const next = () => setSlide((idx) => (idx + 1) % allPhotos.length)

  return (
    <div className="p04-gallery">
      <img
        key={current.url}
        src={current.url}
        alt={descriptiveAlt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="p04-media-img p04-gallery-img"
        onError={(e) => handleImageError(e, current.url)}
      />

      {hasMultiple && (
        <>
          <button
            type="button"
            className="p04-gallery-nav p04-gallery-nav--prev"
            aria-label="Fotografía anterior"
            onClick={prev}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="p04-gallery-nav p04-gallery-nav--next"
            aria-label="Siguiente fotografía"
            onClick={next}
          >
            <ChevronRight size={20} />
          </button>

          <div className="p04-gallery-controls" aria-label="Galería de fotografías">
            <span className="p04-gallery-counter">
              <Camera size={12} aria-hidden="true" /> {safeIndex + 1} / {allPhotos.length}
            </span>
            <div className="p04-gallery-dots">
              {allPhotos.map((item, i) => (
                <button
                  key={item.url}
                  type="button"
                  className={`p04-gallery-dot ${i === safeIndex ? 'is-active' : ''}`}
                  aria-label={`Ver fotografía ${i + 1}`}
                  aria-pressed={i === safeIndex}
                  onClick={() => setSlide(i)}
                />
              ))}
            </div>
          </div>
        </>
      )}

      <span className="p04-gallery-credit">
        Foto:{' '}
        {current.sourceUrl ? (
          <a href={current.sourceUrl} target="_blank" rel="noopener noreferrer">{current.author}</a>
        ) : (
          <span>{current.author || 'Google'}</span>
        )}
        {' · '}
        {current.licenseUrl
          ? <a href={current.licenseUrl} target="_blank" rel="noopener noreferrer">{current.license}</a>
          : <span>{current.license || 'Google'}</span>}
        {current.placeUrl && <> · <a href={current.placeUrl} target="_blank" rel="noopener noreferrer">Ver en Google Maps</a></>}
      </span>
    </div>
  )
}
