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

// Per-place isolated cache keyed strictly by `photo:${placeId}:${maxWidthPx}`
const photoListCache = new Map()
const inflight = new Map()
const loggedDiagnostics = new Set()

function getUniquePlaceId(place) {
  return String(place?.id || place?.slug || '').trim()
}

function fetchExactPlacePhotos(place, token, { canton = '', maxWidthPx = 800 } = {}) {
  const placeId = getUniquePlaceId(place)
  if (!placeId) return Promise.resolve([])
  const cacheKey = `photo:${placeId}:${maxWidthPx}`
  if (photoListCache.has(cacheKey)) {
    return Promise.resolve(photoListCache.get(cacheKey).map((item) => ({ ...item })))
  }
  if (inflight.has(cacheKey)) return inflight.get(cacheKey)

  const params = new URLSearchParams({
    v: 'exact5',
    slug: place.slug || placeId,
    name: place.name || '',
    province: place.province || '',
    ...(place.category ? { category: place.category } : {}),
    ...(canton ? { canton } : {}),
    ...(place.latitude != null ? { lat: String(place.latitude) } : {}),
    ...(place.longitude != null ? { lng: String(place.longitude) } : {}),
    maxWidthPx: String(maxWidthPx),
    ...(place.google_place_id ? { googlePlaceId: place.google_place_id } : {}),
  })

  const timeoutPromise = new Promise((resolve) => {
    window.setTimeout(() => resolve([]), 6500)
  })

  const requestPromise = api(`explore/place-photo?${params.toString()}`, { token })
    .then((res) => {
      const rawList = Array.isArray(res?.photos) ? res.photos : (res?.photo ? [res.photo] : [])
      const clonedList = rawList.map((item) => ({ ...item, placeId }))
      photoListCache.set(cacheKey, clonedList)
      return clonedList
    })
    .catch(() => [])
    .finally(() => {
      inflight.delete(cacheKey)
    })

  const promise = Promise.race([requestPromise, timeoutPromise])
  inflight.set(cacheKey, promise)
  return promise
}

export default function PlaceMedia({ place, canton = '', token, variant = 'card', onSuggestPhoto }) {
  const placeId = getUniquePlaceId(place)
  const curated = catalogPhoto(place.slug)
  const directImage = place.photos?.[0]?.url || place.imageUrl || place.photoUrl || ''
  const maxWidthPx = variant === 'hero' ? 1200 : 800
  const cacheKey = `photo:${placeId}:${maxWidthPx}`
  const containerRef = useRef(null)
  const [visible, setVisible] = useState(variant === 'hero' || Boolean(directImage) || photoListCache.has(cacheKey))
  const [remoteList, setRemoteList] = useState(() => (
    photoListCache.has(cacheKey) ? photoListCache.get(cacheKey).map((item) => ({ ...item })) : undefined
  ))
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

  // Fetch per-place photos when no curated/direct image exists (or always in hero gallery)
  useEffect(() => {
    const shouldFetch = variant === 'hero' || (!curated && !directImage)
    if (!shouldFetch || !visible || !token || remoteList !== undefined) return undefined
    let active = true
    fetchExactPlacePhotos(place, token, { canton, maxWidthPx }).then((list) => {
      if (active) setRemoteList(list)
    })
    return () => { active = false }
  }, [variant, curated, directImage, visible, token, remoteList, place, canton, maxWidthPx])

  const allPhotos = useMemo(() => {
    const merged = []
    const seen = new Set()

    // 1. Photos attached directly to this place object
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

    // 2. Direct place.imageUrl or place.photoUrl field
    const directFieldUrl = place.imageUrl || place.photoUrl
    if (directFieldUrl && !seen.has(directFieldUrl)) {
      seen.add(directFieldUrl)
      merged.push({
        url: directFieldUrl,
        title: place.name,
        author: place.photo_credit || 'Catálogo RUTEA',
        license: place.photo_license || 'Licencia',
        source: place.photo_source || 'Catálogo RUTEA',
      })
    }

    // 3. Curated editorial photo mapped strictly by this place's slug
    if (curated?.src && !seen.has(curated.src)) {
      seen.add(curated.src)
      merged.push({
        url: curated.src,
        title: curated.title,
        author: curated.author,
        license: 'Licencia',
        licenseUrl: curated.license,
        source: 'Catálogo editorial RUTEA',
        sourceUrl: curated.source,
      })
    }

    // 4. Per-place remote photos resolved by backend
    for (const item of remoteList ?? []) {
      if (!item?.url || seen.has(item.url)) continue
      seen.add(item.url)
      merged.push({ ...item })
    }

    return merged.filter((item) => !brokenUrls.has(item.url))
  }, [place.photos, place.imageUrl, place.photoUrl, place.photo_credit, place.photo_license, place.photo_source, place.name, curated, remoteList, brokenUrls])

  const safeIndex = allPhotos.length ? slide % allPhotos.length : 0
  const current = allPhotos[safeIndex] ?? null
  const loading = !current && remoteList === undefined && Boolean(token)

  // Resolution order matching specification (never mutating shared objects)
  const image =
    current?.url ||
    (!brokenUrls.has(place.photos?.[0]?.url) && place.photos?.[0]?.url) ||
    (!brokenUrls.has(place.imageUrl) && place.imageUrl) ||
    (!brokenUrls.has(place.photoUrl) && place.photoUrl) ||
    PLACEHOLDER_URL

  const isPlaceholder = image === PLACEHOLDER_URL
  const resolvedSource = isPlaceholder ? 'Placeholder local (Fotografía no disponible)' : (current?.source || 'Catálogo RUTEA')

  // Console diagnostic per place (ID, name, source, final URL)
  useEffect(() => {
    if (loading || !placeId) return
    const diagKey = `${variant}:${placeId}:${image}`
    if (loggedDiagnostics.has(diagKey)) return
    loggedDiagnostics.add(diagKey)
    console.info('[RUTEA Photo]', {
      id: placeId,
      nombre: place.name,
      fuente: resolvedSource,
      url: image,
    })
  }, [loading, placeId, place.name, resolvedSource, image, variant])

  const MarkerIcon = CATEGORY_MARKERS[place.category] || MapPin

  const handleImageError = (event, url) => {
    const img = event?.currentTarget
    if (img && !img.dataset.fallbackApplied && url !== PLACEHOLDER_URL) {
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
    if (loading) {
      return (
        <div ref={containerRef} className="p04-media-fallback p04-media-fallback--loading">
          <MarkerIcon size={24} aria-hidden="true" />
          <span className="p04-placeholder-label">Cargando fotografía…</span>
        </div>
      )
    }

    if (!isPlaceholder && current) {
      return (
        <figure ref={containerRef} className="place-photo catalog-photo">
          {allPhotos.length > 1 && (
            <span className="p04-photo-count-badge" title={`${allPhotos.length} fotografías reales en la ficha`}>
              <Camera size={11} aria-hidden="true" /> {allPhotos.length}
            </span>
          )}
          <img
            src={image}
            alt={descriptiveAlt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="p04-media-img"
            onError={(e) => handleImageError(e, image)}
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

    // Distinct placeholder state — never presented as a real photo of the place
    return (
      <figure ref={containerRef} className="place-photo catalog-photo p04-placeholder-wrap">
        <img
          src={PLACEHOLDER_URL}
          alt={`Fotografía no disponible para ${place.name}`}
          loading="lazy"
          decoding="async"
          className="p04-media-img p04-placeholder-img"
        />
        <div className="p04-placeholder-overlay">
          <MarkerIcon size={22} aria-hidden="true" />
          <span className="p04-placeholder-badge">Fotografía no disponible</span>
        </div>
        {onSuggestPhoto && (
          <button type="button" className="p04-suggest-photo-btn" onClick={() => onSuggestPhoto(place)}>
            Sugerir una foto
          </button>
        )}
      </figure>
    )
  }

  // ---------- HERO GALLERY VARIANT (P04 Detail Sheet) ----------
  if (loading) {
    return (
      <div className="p04-gallery p04-gallery--reference p04-media-fallback p04-media-fallback--loading">
        <MarkerIcon size={32} aria-hidden="true" />
        <span className="p04-gallery-credit">Cargando fotografía…</span>
      </div>
    )
  }

  if (isPlaceholder || !current) {
    return (
      <div className="p04-gallery p04-placeholder-wrap">
        <img
          src={PLACEHOLDER_URL}
          alt={`Fotografía no disponible para ${place.name}`}
          loading="lazy"
          decoding="async"
          className="p04-media-img p04-gallery-img p04-placeholder-img"
        />
        <div className="p04-placeholder-overlay">
          <MarkerIcon size={28} aria-hidden="true" />
          <span className="p04-placeholder-badge">Fotografía no disponible</span>
        </div>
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
        key={image}
        src={image}
        alt={descriptiveAlt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="p04-media-img p04-gallery-img"
        onError={(e) => handleImageError(e, image)}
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
