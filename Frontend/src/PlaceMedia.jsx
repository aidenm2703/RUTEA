import { useEffect, useMemo, useRef, useState } from 'react'
import { BedDouble, Camera, ChevronLeft, ChevronRight, Landmark, MapPin, Trees, Utensils } from 'lucide-react'
import { api } from './services/api'
import { catalogPhoto } from './media'
const CATEGORY_MARKERS = {
  nature: Trees,
  restaurant: Utensils,
  culture: Landmark,
  lodging: BedDouble,
}

// Client-side cache of exact-place photo arrays shared between PlaceCard and PlaceDetailSheet
const photoListCache = new Map()
const inflight = new Map()
const categoryIcons = { nature: Trees, culture: Landmark, restaurant: Utensils, lodging: BedDouble }

function fetchExactPlacePhotos(place, token, { canton = '', maxWidthPx = 640 } = {}) {
  const key = `${place.slug || place.name}:${maxWidthPx}`
  if (photoListCache.has(key)) return Promise.resolve(photoListCache.get(key))
  if (inflight.has(key)) return inflight.get(key)

  const params = new URLSearchParams({
    v: 'exact3',
    slug: place.slug || '',
    name: place.name || '',
    province: place.province || '',
    ...(canton ? { canton } : {}),
    maxWidthPx: String(maxWidthPx),
    ...(place.google_place_id ? { googlePlaceId: place.google_place_id } : {}),
  })

  const promise = api(`explore/place-photo?${params.toString()}`, { token })
    .then((res) => {
      const list = Array.isArray(res?.photos) ? res.photos : (res?.photo ? [res.photo] : [])
      // Google photoUri values are temporary and must not be cached.
      if (list.length > 0 && !list.some((photo) => photo.source === 'Google Places')) photoListCache.set(key, list)
      return list
    })
    .catch(() => [])
    .finally(() => {
      inflight.delete(key)
    })

  inflight.set(key, promise)
  return promise
}

export default function PlaceMedia({ place, canton = '', token, variant = 'card', onSuggestPhoto }) {
  const curated = catalogPhoto(place.slug)
  const maxWidthPx = variant === 'hero' ? 1200 : 640
  const cacheKey = `${place.slug || place.name}:${maxWidthPx}`
  const containerRef = useRef(null)
  const [visible, setVisible] = useState(variant === 'hero' || photoListCache.has(cacheKey))
  const [remoteList, setRemoteList] = useState(() => (photoListCache.has(cacheKey) ? photoListCache.get(cacheKey) : undefined))
  const [brokenUrls, setBrokenUrls] = useState(() => new Set())
  const [retryUrls, setRetryUrls] = useState(() => new Set())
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

  // Fetch exact-place photos: on cards when no curated photo exists, and ALWAYS in hero to gather full gallery
  useEffect(() => {
    const shouldFetch = variant === 'hero' || !curated
    if (!shouldFetch || !visible || !token || remoteList !== undefined) return undefined
    let active = true
    fetchExactPlacePhotos(place, token, { canton, maxWidthPx }).then((list) => {
      if (active) setRemoteList(list)
    })
    return () => { active = false }
  }, [variant, curated, visible, token, remoteList, place, canton, maxWidthPx])

  const allPhotos = useMemo(() => {
    const merged = []
    const seen = new Set()
    if (curated?.src) {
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
    for (const item of remoteList ?? []) {
      if (!item?.url || seen.has(item.url)) continue
      seen.add(item.url)
      merged.push(item)
    }
    return merged.filter((item) => !brokenUrls.has(item.url))
  }, [curated, remoteList, brokenUrls])

  const safeIndex = allPhotos.length ? slide % allPhotos.length : 0
  const current = allPhotos[safeIndex] ?? null
  const MarkerIcon = CATEGORY_MARKERS[place.category] ?? categoryIcons[place.category] ?? MapPin

  const handleBroken = (url) => {
    if (!retryUrls.has(url)) {
      setRetryUrls((prev) => new Set(prev).add(url))
      return
    }
    setBrokenUrls((prev) => {
      const next = new Set(prev)
      next.add(url)
      return next
    })
  }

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
            src={retryUrls.has(current.url) ? `${current.url}${current.url?.includes('?') ? '&' : '?'}rutea_retry=1` : current.url ?? current.src}
            alt={current.title || place.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="p04-media-img"
            onError={() => handleBroken(current.url)}
          />
          <figcaption>
            <a href={current.sourceUrl ?? current.source} target="_blank" rel="noopener noreferrer">
              {current.author || 'Google'}
            </a>
            {' · '}
            <span>{current.source === 'Google Places' ? 'Google' : current.license || 'Licencia'}</span>
            {current.placeUrl && <> · <a href={current.placeUrl} target="_blank" rel="noopener noreferrer">Ver en Google Maps</a></>}
          </figcaption>
        </figure>
      )
    }

    const loading = remoteList === undefined && Boolean(token)
    return (
      <div
        ref={containerRef}
        className={`p04-media-fallback ${loading ? 'p04-media-fallback--loading' : ''}`}
      >
        <MarkerIcon size={24} aria-hidden="true" />
        <span className="p04-placeholder-label">
          {loading ? 'Buscando fotografía del lugar…' : 'Foto no disponible'}
        </span>
        {!loading && (onSuggestPhoto ? (
          <button type="button" className="p04-suggest-photo-btn" onClick={() => onSuggestPhoto(place)}>
            Sugerir una foto
          </button>
        ) : (
          <a href="#vista=comunidad" aria-label={`Sugerir una foto verificada para ${place.name}`}>Sugerir una foto</a>
        ))}
      </div>
    )
  }

  // ---------- HERO GALLERY VARIANT (P04 Detail Sheet) ----------
  if (!current) {
    const loading = remoteList === undefined && Boolean(token)
    return (
      <div className="p04-gallery p04-gallery--reference p04-media-fallback">
        <MarkerIcon size={32} aria-hidden="true" />
        <span className="p04-gallery-credit">
          {loading ? 'Buscando foto del sitio…' : 'Foto no disponible'}
        </span>
        {!loading && (onSuggestPhoto ? (
          <button type="button" className="p04-suggest-photo-btn" onClick={() => onSuggestPhoto(place)}>
            Sugerir una foto
          </button>
        ) : (
          <a href="#vista=comunidad" aria-label={`Sugerir una foto verificada para ${place.name}`}>Sugerir una foto</a>
        ))}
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
        src={retryUrls.has(current.url) ? `${current.url}${current.url?.includes('?') ? '&' : '?'}rutea_retry=1` : current.url}
        alt={current.title || place.name}
        referrerPolicy="no-referrer"
        className="p04-media-img p04-gallery-img"
        onError={() => handleBroken(current.url)}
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
        <a href={current.sourceUrl} target="_blank" rel="noopener noreferrer">{current.author}</a>
        {' · '}
        {current.licenseUrl
          ? <a href={current.licenseUrl} target="_blank" rel="noopener noreferrer">{current.license}</a>
          : <span>{current.license}</span>}
        {current.placeUrl && <> · <a href={current.placeUrl} target="_blank" rel="noopener noreferrer">Ver en Google Maps</a></>}
      </span>
    </div>
  )
}
