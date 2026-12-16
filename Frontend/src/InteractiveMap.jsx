import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ChevronDown, Compass, EyeOff, LocateFixed, MapPin, Minus, Plus, Radar, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { api } from './services/api'
import { catalogPhoto } from './media'
import { categories } from './utils/catalog-filters'
import AgentCard from './AgentCard'
import ProactiveNudge from './ProactiveNudge'
import { startLiveLocationWatch, stopLiveLocationWatch, useLiveLocation } from './services/liveLocation'

const CR_CENTER = [9.9333, -84.0833]
const CR_ZOOM = 8

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function computeScaleInfo(lat, zoom) {
  const metersPerPixel = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / (2 ** zoom)
  const rawMeters = metersPerPixel * 110
  const steps = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000]
  const niceMeters = steps.find((s) => s >= rawMeters) ?? 200000
  const barWidth = Math.max(54, Math.min(130, Math.round(niceMeters / metersPerPixel)))
  const label = niceMeters >= 1000 ? `${niceMeters / 1000} km` : `${niceMeters} m`
  const ratio = Math.max(1000, Math.round((metersPerPixel * 3779.527) / 1000) * 1000)
  return { barWidth, label, ratioText: `1:${ratio.toLocaleString('es-CR')}` }
}

const FOOD_CHOICES = [
  { id: 'tipica', label: 'Comida típica' },
  { id: 'carne', label: 'Con carne' },
  { id: 'vegetariana', label: 'Vegetariano' },
  { id: 'mariscos', label: 'Mariscos' },
  { id: 'cafe', label: 'Café o algo dulce' },
  { id: 'cualquiera', label: 'Sorpréndeme' },
]

function restaurantMatchesCravings(place, cravings) {
  if (!cravings.length || cravings.includes('cualquiera')) return true
  const text = `${place.name} ${place.subtype ?? ''} ${place.visit_notes ?? ''} ${(place.cuisine_codes ?? []).join(' ')}`.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  return cravings.every((craving) => {
    if (craving === 'vegetariana') return Boolean(place.vegan_menu || place.vegetarian_options)
    if (craving === 'carne') return place.meat_options === true
    if (craving === 'cafe') return (place.cuisine_codes ?? []).includes('coffee_shop') || /cafe|cafeteria|panaderia/.test(text)
    if (craving === 'mariscos') return (place.cuisine_codes ?? []).includes('seafood') || /marisco|pescado|seafood|fish|sushi/.test(text)
    if (craving === 'tipica') return (place.cuisine_codes ?? []).some((code) => ['costa_rican', 'local', 'regional'].includes(code))
      || /comida tipica|comida tradicional|costarricense|casado|gallo pinto/.test(text)
    return true
  })
}

function createAuthTileLayer(token) {
  const AuthTileLayer = L.TileLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement('img')
      tile.alt = ''
      tile.setAttribute('role', 'presentation')
      const { z, x, y } = coords
      const fallbackUrl = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`
      if (!token) {
        tile.onload = () => done(null, tile)
        tile.onerror = (err) => done(err, tile)
        tile.src = fallbackUrl
        return tile
      }
      let objectUrl = ''
      fetch(`/api/explore/tiles/${z}/${x}/${y}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => (res.ok ? res.blob() : null))
        .then((blob) => {
          if (blob) {
            objectUrl = URL.createObjectURL(blob)
            tile.onload = () => {
              done(null, tile)
              setTimeout(() => URL.revokeObjectURL(objectUrl), 15000)
            }
            tile.onerror = () => {
              URL.revokeObjectURL(objectUrl)
              tile.onload = () => done(null, tile)
              tile.src = fallbackUrl
            }
            tile.src = objectUrl
          } else {
            tile.onload = () => done(null, tile)
            tile.onerror = (err) => done(err, tile)
            tile.src = fallbackUrl
          }
        })
        .catch(() => {
          tile.onload = () => done(null, tile)
          tile.onerror = (err) => done(err, tile)
          tile.src = fallbackUrl
        })
      return tile
    },
  })
  return new AuthTileLayer('', {
    maxZoom: 18,
    minZoom: 6,
    attribution: '© MapTiler · © OpenStreetMap',
  })
}

function buildPopupHtml(place) {
  const photo = catalogPhoto(place.slug)
  const isFree = place.services?.includes('free')
  const hasAccess = Boolean(place.accessibility_features?.length)
  const categoryName = place.subtype || categories[place.category] || place.category || 'Destino'
  const stamp = place.evidence_kind === 'openstreetmap' ? 'OSM COMUNITARIO' : 'CATÁLOGO RUTEA'
  const noteText = place.visit_notes && place.visit_notes !== place.subtype
    ? place.visit_notes.slice(0, 115) + (place.visit_notes.length > 115 ? '…' : '')
    : (place.address || `${place.province || 'Costa Rica'} · Punto cartográfico documentado`)

  return `
    <div class="p03-popup-card">
      ${photo ? `
        <div class="p03-popup-media">
          <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.title)}" />
          <span class="p03-popup-stamp">${escapeHtml(stamp)}</span>
        </div>
      ` : ''}
      <div class="p03-popup-body">
        <span class="p03-popup-eyebrow">${escapeHtml([place.province, categoryName].filter(Boolean).join(' · '))}</span>
        <h3>${escapeHtml(place.name)}</h3>
        <p class="p03-popup-note">${escapeHtml(noteText)}</p>
        <div class="p03-popup-badges">
          ${isFree ? '<span class="p03-popup-badge">Entrada gratuita</span>' : ''}
          ${hasAccess ? `<span class="p03-popup-badge p03-popup-badge--access">Ley 7600 (${place.accessibility_features.length})</span>` : ''}
          ${place.hours ? '<span class="p03-popup-badge">Horario registrado</span>' : ''}
        </div>
        <div class="p03-popup-actions">
          <button type="button" class="p03-popup-btn-primary" data-action="detail">Ver ficha</button>
          <button type="button" class="p03-popup-btn-secondary" data-action="filter">Filtrar</button>
        </div>
      </div>
    </div>
  `
}

export default function InteractiveMap({ token, places = [], routeGeometry = [], provinces = [], cantons = [], onSelectPlace, onOpenDetail, onHideMap, showSnitLayers = false, insightSlug = null }) {
  const mapNodeRef = useRef(null)
  const mapRef = useRef(null)
  const markersLayerRef = useRef(null)
  const routeLayerRef = useRef(null)
  const onSelectPlaceRef = useRef(onSelectPlace)
  const onOpenDetailRef = useRef(onOpenDetail)
  const liveLocation = useLiveLocation()

  const [geoQuery, setGeoQuery] = useState('')
  const [geoResults, setGeoResults] = useState([])
  const [nearby, setNearby] = useState(null)
  const [busyNearby, setBusyNearby] = useState(false)
  const [locationState, setLocationState] = useState('idle')
  const [locationPlaces, setLocationPlaces] = useState([])
  const [locationRestaurants, setLocationRestaurants] = useState([])
  const [locationForecast, setLocationForecast] = useState(null)
  const currentCoords = liveLocation.coordinates
  const locationAccuracy = liveLocation.accuracy
  const [discoveryArea, setDiscoveryArea] = useState('current')
  const [discoveryCategory, setDiscoveryCategory] = useState('all')
  const [discoveryCost, setDiscoveryCost] = useState('all')
  const [discoveryRadius, setDiscoveryRadius] = useState(25)
  const [discovery, setDiscovery] = useState(null)
  const [discoveryLoading, setDiscoveryLoading] = useState(false)
  const [discoveryError, setDiscoveryError] = useState('')
  const [surveyOpen, setSurveyOpen] = useState(false)
  const [surveyInterests, setSurveyInterests] = useState([])
  const [savedPreferences, setSavedPreferences] = useState({})
  const [surveySaved, setSurveySaved] = useState(false)
  const [foodFilters, setFoodFilters] = useState([])
  const [selectedSlug, setSelectedSlug] = useState('')
  const [viewState, setViewState] = useState({ lat: CR_CENTER[0], lon: CR_CENTER[1], zoom: CR_ZOOM })
  const loadDiscoveryRef = useRef(null)
  const discoveryAreaRef = useRef(discoveryArea)

  useEffect(() => {
    discoveryAreaRef.current = discoveryArea
  }, [discoveryArea])

  useEffect(() => {
    onSelectPlaceRef.current = onSelectPlace
    onOpenDetailRef.current = onOpenDetail
  }, [onSelectPlace, onOpenDetail])

  useEffect(() => {
    if (!token) return
    api('me/preferences', { token }).then(({ preferences }) => {
      if (Array.isArray(preferences?.interests)) setSurveyInterests(preferences.interests)
      setSavedPreferences(preferences ?? {})
    }).catch(() => {})
  }, [token])

  useEffect(() => {
    if (token && typeof localStorage !== 'undefined' && localStorage.getItem('rutea-location-consent') === 'granted') {
      startLiveLocationWatch()
    }
  }, [token])

  const mappable = useMemo(
    () => places.filter((p) => p.latitude != null && p.longitude != null
      && Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude))).slice(0, 120),
    [places],
  )
  const nearbyRestaurants = locationRestaurants
  const matchingRestaurants = nearbyRestaurants.filter((place) => restaurantMatchesCravings(place, foodFilters))
  const cravingMatches = matchingRestaurants.slice(0, 5)

  // Initialize Leaflet map once
  useEffect(() => {
    const container = mapNodeRef.current
    if (!container || mapRef.current) return

    const map = L.map(container, {
      center: CR_CENTER,
      zoom: CR_ZOOM,
      zoomControl: false,
      scrollWheelZoom: true,
    })

    createAuthTileLayer(token).addTo(map)
    markersLayerRef.current = L.layerGroup().addTo(map)
    routeLayerRef.current = L.layerGroup().addTo(map)

    const syncView = () => {
      const c = map.getCenter()
      setViewState({ lat: c.lat, lon: c.lng, zoom: map.getZoom() })
    }
    map.on('moveend zoomend', syncView)
    mapRef.current = map
    let cancelled = false
    if (showSnitLayers && token) {
      const layersControl = L.control.layers(null, {}, { collapsed: true, position: 'topright' }).addTo(map)
      map.attributionControl.addAttribution('Capas GeoJSON: SNIT Costa Rica')
      api('explore/snit-layers', { token }).then(async ({ layers = [] }) => {
        for (const [index, layer] of layers.entries()) {
          const result = await api(`explore/snit-layers/${encodeURIComponent(layer.id)}`, { token })
          if (cancelled || !result.geojson) return
          const overlay = L.geoJSON(result.geojson, {
            style: { color: ['#386641', '#b08968', '#1b4965', '#bc4749'][index % 4], weight: 2, fillOpacity: 0.12 },
            onEachFeature: (feature, featureLayer) => {
              const label = feature.properties?.name ?? feature.properties?.NOMBRE ?? layer.name
              featureLayer.bindPopup(`<strong>${escapeHtml(label)}</strong><br><small>Fuente: SNIT Costa Rica</small>`)
            },
          })
          layersControl.addOverlay(overlay, escapeHtml(layer.name))
        }
      }).catch(() => {})
    }

    return () => {
      cancelled = true
      map.off('moveend zoomend', syncView)
      map.remove()
      mapRef.current = null
      markersLayerRef.current = null
      routeLayerRef.current = null
    }
  }, [token, showSnitLayers])

  const loadDiscovery = useCallback(async ({ lat, lon, provinceSlug = '', radiusKm = discoveryRadius, category = discoveryCategory, cost = discoveryCost }) => {
    if (!token) return
    setDiscoveryLoading(true)
    setDiscoveryError('')
    try {
      const params = new URLSearchParams({ radiusKm: String(radiusKm), category, cost })
      if (provinceSlug) params.set('provinceSlug', provinceSlug)
      else { params.set('lat', String(lat)); params.set('lon', String(lon)) }
      const data = await api(`explore/discover?${params}`, { token })
      setDiscovery(data)
      {
        const placesNear = [...(data.catalog ?? []), ...(data.google ?? []).map((place) => ({
          ...place,
          category: (place.types ?? []).some((type) => ['restaurant', 'cafe', 'bakery'].includes(type)) ? 'restaurant' : place.primaryType,
          province_slug: data.detectedProvince ?? '',
          province: data.detectedProvince ?? '',
        }))].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
        setLocationPlaces(placesNear.slice(0, 80))
        setLocationRestaurants(provinceSlug ? [] : placesNear.filter((place) => place.category === 'restaurant'))
        setLocationState(placesNear.length ? 'ready' : 'empty')
      }
      if (data.center) mapRef.current?.flyTo([data.center.lat, data.center.lon], provinceSlug ? 9 : 12, { duration: 0.8 })
    } catch (error) {
      setDiscoveryError(error.message || 'No se pudo buscar lugares en esta zona.')
      if (!provinceSlug) setLocationState('error')
    } finally {
      setDiscoveryLoading(false)
    }
  }, [token, discoveryRadius, discoveryCategory, discoveryCost])

  useEffect(() => {
    loadDiscoveryRef.current = loadDiscovery
  }, [loadDiscovery])

  // The shared watch stays alive as the traveler moves between RUTEA sections.
  const lastNearbyRequestRef = useRef(null)
  const lastWeatherRequestAtRef = useRef(0)
  useEffect(() => {
    if (!token || !currentCoords) return
    const { lat, lon } = currentCoords
    const now = Date.now()
    const previous = lastNearbyRequestRef.current
    const movedKm = previous ? Math.hypot((lat - previous.lat) * 111, (lon - previous.lon) * 70) : Infinity
    if (discoveryArea === 'current' && (!previous || movedKm >= 0.2 || now - previous.at >= 60_000)) {
      lastNearbyRequestRef.current = { lat, lon, at: now }
      setLocationState('loading')
      void loadDiscoveryRef.current?.({ lat, lon })
    }
    if (now - lastWeatherRequestAtRef.current >= 5 * 60_000) {
      lastWeatherRequestAtRef.current = now
      api(`weather?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&days=3`, { token })
        .then((weather) => { if (weather?.forecast) setLocationForecast(weather.forecast) })
        .catch(() => {})
    }
  }, [token, currentCoords, discoveryArea])

  async function saveExplorerSurvey(event) {
    event.preventDefault()
    try {
      const response = await api('me/preferences', { token, method: 'PUT', body: { ...savedPreferences, interests: surveyInterests, dietaryPrefs: savedPreferences.dietary_prefs ?? [], accessibilityNeeds: savedPreferences.accessibility_needs ?? [], travelStyle: savedPreferences.travel_style ?? 'balanced', allowPersonalization: true, passportVisibility: savedPreferences.passport_visibility ?? 'private' } })
      setSavedPreferences(response.preferences ?? {})
      setSurveySaved(true)
      setSurveyOpen(false)
      const preferenceScore = (place) => Number(surveyInterests.includes(place.category)
        || (place.category === 'nature' && surveyInterests.includes('biodiversity'))
        || (place.category === 'restaurant' && surveyInterests.includes('gastronomy')))
      setLocationPlaces((items) => [...items].sort((a, b) => preferenceScore(b) - preferenceScore(a) || a.distanceKm - b.distanceKm))
    } catch { setSurveySaved(false) }
  }

  // Render markers whenever mappable places or selection changes
  useEffect(() => {
    const map = mapRef.current
    const layer = markersLayerRef.current
    if (!map || !layer) return
    layer.clearLayers()

    mappable.forEach((place) => {
      const lat = Number(place.latitude)
      const lon = Number(place.longitude)
      const isFree = place.services?.includes('free')
      const isAccessible = Boolean(place.accessibility_features?.length)
      const isSelected = place.slug === selectedSlug
      // Pin del agente: el lugar que propuso el Explorador se destaca con su propio símbolo.
      const isInsight = place.slug === insightSlug
      const modifier = isSelected ? 'p03-pin--selected' : isInsight ? 'p03-pin--insight' : isAccessible ? 'p03-pin--access' : isFree ? 'p03-pin--free' : ''
      const symbol = isInsight ? '✦' : isAccessible ? '♿' : isFree ? '★' : '●'

      const icon = L.divIcon({
        className: 'p03-pin-wrapper',
        html: `<div class="p03-pin ${modifier}"><span>${symbol}</span></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 29],
        popupAnchor: [0, -28],
      })

      const marker = L.marker([lat, lon], { icon, title: place.name })
      marker.bindPopup(buildPopupHtml(place), { maxWidth: 280, minWidth: 268 })

      marker.on('click', () => {
        setSelectedSlug(place.slug)
      })

      marker.on('popupopen', (event) => {
        const popupEl = event.popup.getElement()
        if (!popupEl) return
        const detailBtn = popupEl.querySelector('[data-action="detail"]')
        const filterBtn = popupEl.querySelector('[data-action="filter"]')
        if (detailBtn) {
          detailBtn.onclick = () => {
            if (onOpenDetailRef.current) onOpenDetailRef.current(place)
            else if (onSelectPlaceRef.current) onSelectPlaceRef.current(place)
          }
        }
        if (filterBtn) {
          filterBtn.onclick = () => {
            if (onSelectPlaceRef.current) onSelectPlaceRef.current(place)
          }
        }
      })

      marker.addTo(layer)
    })
  }, [mappable, selectedSlug, insightSlug])

  // Render optional route polyline
  useEffect(() => {
    const layer = routeLayerRef.current
    const map = mapRef.current
    if (!layer || !map) return
    layer.clearLayers()
    if (routeGeometry?.length > 1) {
      const latLngs = routeGeometry.map(([lon, lat]) => [lat, lon])
      const poly = L.polyline(latLngs, { color: '#386641', weight: 4, opacity: 0.9, dashArray: '8 6' })
      poly.addTo(layer)
      map.fitBounds(poly.getBounds(), { padding: [36, 36] })
    }
  }, [routeGeometry])

  async function runGeocode(event) {
    event.preventDefault()
    if (geoQuery.trim().length < 2) return
    try {
      const data = await api(`explore/geocode?q=${encodeURIComponent(geoQuery.trim())}`, { token })
      setGeoResults(data.features ?? [])
      if (data.features?.[0]?.latitude != null && mapRef.current) {
        mapRef.current.flyTo([data.features[0].latitude, data.features[0].longitude], 12, { duration: 0.9 })
      }
    } catch {
      setGeoResults([])
    }
  }

  async function inspectNearby() {
    setBusyNearby(true)
    try {
      const data = await api(
        `explore/nearby?lat=${viewState.lat.toFixed(5)}&lon=${viewState.lon.toFixed(5)}&q=${encodeURIComponent(geoQuery.trim())}`,
        { token },
      )
      setNearby(data)
    } catch {
      setNearby(null)
    } finally {
      setBusyNearby(false)
    }
  }

  const scaleInfo = computeScaleInfo(viewState.lat, viewState.zoom)
  const effectiveLocationState = !token
    ? 'login'
    : (typeof navigator === 'undefined' || !navigator.geolocation)
      ? 'unavailable'
      : liveLocation.status === 'granted' ? locationState : liveLocation.status

  return (
    <section className="p03-map-shell" aria-label="Mapa interactivo de Costa Rica">
      <div className="p03-map-header">
        <div className="p03-map-heading">
          <span className="p03-map-eyebrow"><Compass size={14} aria-hidden="true" /> Carta Náutica &amp; Continental</span>
          <h2>Mapa vivo de destinos ({mappable.length})</h2>
        </div>
        <div className="p03-map-toolbar">
          <button type="button" className="p03-map-tool-btn" aria-label="Acercar mapa" onClick={() => mapRef.current?.zoomIn()}>
            <Plus size={15} />
          </button>
          <button type="button" className="p03-map-tool-btn" aria-label="Alejar mapa" onClick={() => mapRef.current?.zoomOut()}>
            <Minus size={15} />
          </button>
          <button type="button" className="p03-map-tool-btn" onClick={() => mapRef.current?.flyTo(CR_CENTER, CR_ZOOM, { duration: 0.8 })}>
            <LocateFixed size={15} /> Centrar CR
          </button>
          <button type="button" className="p03-map-tool-btn" disabled={busyNearby} onClick={inspectNearby}>
            <Radar size={15} /> {busyNearby ? 'Consultando…' : 'Explorar zona'}
          </button>
          {onHideMap && (
            <button type="button" className="p03-map-tool-btn" onClick={onHideMap}>
              <EyeOff size={15} aria-hidden="true" /> Ocultar mapa
            </button>
          )}
        </div>
      </div>

      <section className="p03-location-guide" aria-live="polite" aria-label="Sugerencias cerca de tu ubicación">
        <div className="p03-location-guide-heading">
          <div className="p03-guide-title-wrap">
            <span className="p03-guide-badge" aria-hidden="true">
              <Sparkles size={17} />
            </span>
            <div>
              <span className="p03-map-eyebrow">Agente de exploración</span>
              <h3>{effectiveLocationState === 'loading' ? 'Buscando destinos cerca de ti' : discoveryArea === 'current' ? 'Ideas cerca de ti' : `Ideas en ${provinces.find((province) => province.slug === discoveryArea)?.name || 'la provincia elegida'}`}</h3>
            </div>
          </div>

          <div className="p03-guide-actions">
            {['idle', 'denied', 'unavailable', 'error'].includes(effectiveLocationState) && (
              <button
                type="button"
                className="p03-guide-btn p03-guide-btn--primary"
                onClick={() => {
                  if (typeof localStorage !== 'undefined') localStorage.setItem('rutea-location-consent', 'granted')
                  setLocationState('loading')
                  startLiveLocationWatch()
                }}
              >
                <LocateFixed size={15} aria-hidden="true" />
                <span>Activar ubicación</span>
              </button>
            )}
            {effectiveLocationState === 'granted' && (
              <button
                type="button"
                className="p03-guide-btn p03-guide-btn--active"
                onClick={() => {
                  stopLiveLocationWatch()
                  if (typeof localStorage !== 'undefined') localStorage.removeItem('rutea-location-consent')
                  lastNearbyRequestRef.current = null
                  lastWeatherRequestAtRef.current = 0
                  setLocationPlaces([])
                  setLocationRestaurants([])
                  setLocationForecast(null)
                  setDiscovery(null)
                  setLocationState('idle')
                }}
              >
                <MapPin size={15} aria-hidden="true" />
                <span>Dejar de compartir</span>
              </button>
            )}
            {token && (
              <button
                type="button"
                className={`p03-guide-btn p03-guide-btn--ghost${surveyOpen ? ' is-open' : ''}`}
                aria-expanded={surveyOpen}
                onClick={() => setSurveyOpen((open) => !open)}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>{surveySaved ? 'Mis gustos' : 'Personalizar'}</span>
                <ChevronDown size={14} className="p03-guide-chevron" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        {effectiveLocationState === 'login' && <p className="p03-guide-note">Inicia sesión para recibir recomendaciones del catálogo según tu ubicación.</p>}
        {effectiveLocationState === 'loading' && <p className="p03-guide-note">Si permites el acceso a tu ubicación, RUTEA te mostrará lugares del catálogo en un radio de 35 km.</p>}
        {effectiveLocationState === 'denied' && <p className="p03-guide-note">La ubicación está desactivada. Puedes habilitarla en el navegador o seguir explorando el mapa manualmente.</p>}
        {effectiveLocationState === 'unavailable' && <p className="p03-guide-note">No se pudo obtener tu ubicación. Puedes volver a intentarlo o explorar el mapa manualmente.</p>}
        {effectiveLocationState === 'outside' && <p className="p03-guide-note">La ubicación detectada está fuera de Costa Rica. El mapa sigue disponible para explorar el país.</p>}
        {effectiveLocationState === 'error' && <p className="p03-guide-note">No se pudieron cargar las fichas cercanas. Puedes volver a intentarlo.</p>}
        {effectiveLocationState === 'empty' && <p className="p03-guide-note">No encontramos fichas del catálogo dentro de 35 km. Prueba ampliando la zona con el mapa.</p>}
        {locationForecast?.current && <p className="p03-location-weather"><strong>Clima ahora cerca de ti:</strong> {locationForecast.current.temperatureCelsius} °C (sensación de {locationForecast.current.feelsLikeCelsius} °C) · precipitación {locationForecast.current.precipitationMm ?? 0} mm. <small>Open-Meteo</small></p>}
        {locationAccuracy != null && currentCoords && <p className="p03-location-weather"><strong>Ubicación en vivo activa.</strong> Precisión aproximada reportada por el dispositivo: {locationAccuracy} m. Esto depende del GPS, Wi-Fi y permisos del dispositivo.</p>}
        {nearbyRestaurants.length > 0 && <div className="p03-food-guide">
          <strong>Encontré {nearbyRestaurants.length} restaurantes del catálogo cerca de ti. ¿Qué se te antoja?</strong>
          <p>Combina los filtros que quieras. Solo indicaré cocina o dieta cuando esté documentada en la ficha.</p>
          <div className="p03-food-choices">{FOOD_CHOICES.map((choice) => <button key={choice.id} type="button" className={`p03-map-tool-btn${foodFilters.includes(choice.id) ? ' is-active' : ''}`} aria-pressed={foodFilters.includes(choice.id)} onClick={() => setFoodFilters((current) => current.includes(choice.id) ? current.filter((item) => item !== choice.id) : choice.id === 'cualquiera' ? ['cualquiera'] : [...current.filter((item) => item !== 'cualquiera'), choice.id])}>{choice.label}</button>)}</div>
          {foodFilters.length > 0 && <>
            {cravingMatches.length === 0 ? <p>No hay fichas cercanas con todos esos datos de cocina documentados. Quita un filtro para ver más opciones.</p> : <>
              <p>{matchingRestaurants.length} coincidencias cercanas{foodFilters.includes('vegetariana') ? ' · con opciones vegetarianas documentadas' : ''}{foodFilters.includes('carne') ? ' · con opciones de carne documentadas' : ''}</p>
              <ul>{cravingMatches.map((place) => <li key={place.slug}><strong>{place.name}</strong> · {place.distanceKm} km</li>)}</ul>
              <AgentCard key={`antojo-${foodFilters.join('-')}`} agentId="explorador" token={token} compact autoRun provinces={provinces} cantons={cantons} initialPrompt={`Tengo antojo de ${foodFilters.map((id) => FOOD_CHOICES.find((choice) => choice.id === id)?.label.toLowerCase()).join(' y ')}. Recomiéndame lugares para comer cerca de mi ubicación usando estas opciones y no supongas dietas que no pedí.`} context={{ pantalla: 'antojos cerca de mí', ubicacionActual: currentCoords, destinosCercanos: cravingMatches.map(({ name, province_slug, province, category, distanceKm, address, googleMapsUri, costStatus, source }) => ({ name, province: province || province_slug, category, distanceKm, address, url: googleMapsUri, costStatus, source })) }} />
            </>}
          </>}
        </div>}
        {token && (surveyOpen || surveySaved) && (
          <div className="p03-explorer-survey">
            {surveySaved && !surveyOpen && (
              <small className="p03-survey-saved-hint">El Explorador está usando tus gustos guardados para ordenar sugerencias.</small>
            )}
            {surveyOpen && (
              <form className="p03-survey-form" onSubmit={saveExplorerSurvey}>
                <div className="p03-survey-head">
                  <strong>¿Qué te gustaría descubrir en Costa Rica?</strong>
                  <small>Elegí tus intereses para priorizar resultados</small>
                </div>
                <div className="p03-survey-chips">
                  {[['nature','Naturaleza'],['biodiversity','Aves y biodiversidad'],['culture','Cultura e historia'],['restaurant','Comida local'],['rural','Turismo rural'],['free','Actividades gratis']].map(([id, label]) => {
                    const checked = surveyInterests.includes(id)
                    return (
                      <label key={id} className={`p03-survey-chip${checked ? ' is-checked' : ''}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => setSurveyInterests((list) => event.target.checked ? [...list, id] : list.filter((item) => item !== id))}
                        />
                        <span>{label}</span>
                      </label>
                    )
                  })}
                </div>
                <div className="p03-survey-actions">
                  <button type="submit" className="p03-guide-btn p03-guide-btn--primary">Guardar preferencias</button>
                  <button type="button" className="p03-guide-btn p03-guide-btn--ghost" onClick={() => setSurveyOpen(false)}>Cerrar</button>
                </div>
              </form>
            )}
          </div>
        )}
        {locationPlaces.length > 0 && (
          <div className="p03-location-guide-content">
            <ul className="p03-location-suggestions">
              {locationPlaces.slice(0, 3).map((place) => (
                <li key={place.slug}>
                  <strong>{place.name}</strong>
                  <span>{place.distanceKm} km · {place.category === 'nature' ? 'Naturaleza y aire libre' : place.category === 'culture' ? 'Cultura y patrimonio' : place.category === 'restaurant' ? 'Comida local' : 'Destino de Costa Rica'}</span>
                  <small>{place.category === 'nature' ? 'Puedes buscar senderos, observación de fauna y miradores.' : place.category === 'culture' ? 'Puedes recorrer patrimonio, museos y arquitectura local.' : place.category === 'restaurant' ? 'Puedes probar la cocina local y buscar mercados cercanos.' : 'Abre la ficha para ver actividades y datos disponibles.'}</small>
                </li>
              ))}
            </ul>
            <ProactiveNudge
              surface="mapa"
              token={token}
              onAction={() => {
                setDiscoveryArea('current')
                if (currentCoords) mapRef.current?.flyTo([currentCoords.lat, currentCoords.lon], 12, { duration: 0.8 })
              }}
              context={{
                nearby: locationPlaces.map(({ name, category, distanceKm }) => ({ name, category, distanceKm })),
                area: discovery?.detectedProvince ?? null,
                forecast: discoveryArea === 'current' && locationForecast ? {
                  rainProbability: locationForecast.days?.[0]?.rainProbability ?? null,
                  maxCelsius: locationForecast.days?.[0]?.maxCelsius ?? null,
                  currentCelsius: locationForecast.current?.temperatureCelsius ?? null,
                  precipitationMm: locationForecast.current?.precipitationMm ?? null,
                } : null,
              }}
            />
            <div className="p03-location-agent-buttons">
              <AgentCard agentId="explorador" token={token} compact autoRun provinces={provinces} cantons={cantons} initialPrompt="¿Qué puedo hacer cerca?" context={{ pantalla: 'mapa vivo', provinceSlug: discoveryArea === 'current' ? null : discoveryArea, ubicacionActual: discoveryArea === 'current' ? currentCoords : null, destinosCercanos: locationPlaces.slice(0, 8).map(({ name, province_slug, province, category, distanceKm, address, googleMapsUri, costStatus, source }) => ({ name, province: province || province_slug, category, distanceKm, address, url: googleMapsUri, costStatus, source })) }} />
              <AgentCard agentId="maleta" token={token} compact autoRun provinces={provinces} cantons={cantons} initialPrompt="Con el clima actual de mi ubicación y estos destinos cercanos, ¿qué debo llevar y qué actividades me convienen hoy?" context={{ provinceSlug: discoveryArea === 'current' ? null : discoveryArea, ubicacionActual: discoveryArea === 'current' ? currentCoords : null, pronóstico: locationForecast, destinosCercanos: locationPlaces.slice(0, 8).map(({ name, province_slug, province, category, distanceKm, address, googleMapsUri, costStatus, source }) => ({ name, province: province || province_slug, category, distanceKm, address, url: googleMapsUri, costStatus, source })) }} />
            </div>
          </div>
        )}
        {locationPlaces.length === 0 && discoveryArea === 'current' && currentCoords && locationForecast && (
          <ProactiveNudge
            surface="mapa"
            token={token}
            onAction={() => {
              if (currentCoords) mapRef.current?.flyTo([currentCoords.lat, currentCoords.lon], 12, { duration: 0.8 })
            }}
            context={{
              area: discovery?.detectedProvince ?? null,
              forecast: {
                rainProbability: locationForecast.days?.[0]?.rainProbability ?? null,
                maxCelsius: locationForecast.days?.[0]?.maxCelsius ?? null,
                currentCelsius: locationForecast.current?.temperatureCelsius ?? null,
                precipitationMm: locationForecast.current?.precipitationMm ?? null,
              },
            }}
          />
        )}
        <div className="p03-discovery-panel" aria-label="Explorar lugares y actividades">
          <div className="p03-discovery-head">
            <div>
              <span className="p03-map-eyebrow">Catálogo RUTEA + Google Maps</span>
              <h3>Explora qué hacer aquí o en otra provincia</h3>
            </div>
            {discoveryArea === 'current' && !currentCoords && (
              <span className="p03-discovery-hint-pill">
                <MapPin size={13} aria-hidden="true" />
                Activá ubicación o elegí una provincia
              </span>
            )}
          </div>
          <div className="p03-discovery-controls">
            <label>
              <span>Zona</span>
              <select value={discoveryArea} onChange={(event) => setDiscoveryArea(event.target.value)}>
                <option value="current">Mi ubicación actual</option>
                {provinces.map((province) => <option key={province.slug} value={province.slug}>{province.name}</option>)}
              </select>
            </label>
            <label>
              <span>Actividad</span>
              <select value={discoveryCategory} onChange={(event) => setDiscoveryCategory(event.target.value)}>
                <option value="all">Todas</option><option value="nature">Naturaleza y aire libre</option><option value="culture">Cultura e historia</option><option value="food">Comida</option>
              </select>
            </label>
            <label>
              <span>Costo</span>
              <select value={discoveryCost} onChange={(event) => setDiscoveryCost(event.target.value)}>
                <option value="all">Cualquier costo</option><option value="free">Gratis documentado</option><option value="paid">De pago documentado</option><option value="unknown">Precio por confirmar</option>
              </select>
            </label>
            <label>
              <span>Radio</span>
              <select value={discoveryRadius} onChange={(event) => setDiscoveryRadius(Number(event.target.value))}>
                {[5, 10, 25, 50].map((radius) => <option key={radius} value={radius}>{radius} km</option>)}
              </select>
            </label>
            <button
              type="button"
              className="p03-discovery-submit"
              disabled={discoveryLoading || (discoveryArea === 'current' && !currentCoords)}
              onClick={() => {
                if (discoveryArea === 'current') { if (currentCoords) void loadDiscovery({ ...currentCoords }) }
                else void loadDiscovery({ provinceSlug: discoveryArea })
              }}
            >
              <Search size={15} aria-hidden="true" />
              <span>{discoveryLoading ? 'Buscando…' : 'Buscar opciones'}</span>
            </button>
          </div>
          {discoveryError && <p role="status">{discoveryError}</p>}
          {discovery && <>
            <p className="p03-discovery-summary">{discovery.scope === 'province' ? `Explorando ${discovery.province}` : `Tu ubicación actual${discovery.detectedProvince ? ` · cerca de ${discovery.detectedProvince}` : ''} · radio de ${discovery.radiusKm} km`} · {discovery.catalog.length + discovery.google.length} opciones encontradas</p>
            {!discovery.googleSearchAvailable && <p>La búsqueda ampliada de Google Maps no está configurada temporalmente; mostramos el catálogo RUTEA.</p>}
            {discovery.googleSearchAvailable && discovery.google.length === 0 && <p>Google Maps no devolvió más lugares para esos filtros. Prueba otra categoría o amplía la zona.</p>}
            <div className="p03-discovery-results">
              {[...discovery.catalog, ...discovery.google].slice(0, 30).map((place) => <article className="p03-discovery-card" key={place.slug || place.id}>
                <div><strong>{place.name}</strong><small>{place.distanceKm != null ? `${place.distanceKm} km · ` : ''}{place.province || place.address || place.primaryType || place.subtype || 'Actividad o destino'}</small></div>
                <span className={`p03-cost-tag p03-cost-tag--${place.costStatus}`}>{place.costStatus === 'free' ? 'Gratis documentado' : place.costStatus === 'paid' ? 'De pago documentado' : 'Precio por confirmar'}</span>
                <small className="p03-source-tag">{place.source}{place.rating ? ` · ★ ${place.rating} (${place.userRatingCount || 0})` : ''}{place.openNow === true ? ' · Abierto' : place.openNow === false ? ' · Cerrado' : ''}</small>
                {place.address && <small>{place.address}</small>}
                {place.latitude != null && place.longitude != null && <button type="button" className="p03-map-tool-btn" onClick={() => mapRef.current?.flyTo([place.latitude, place.longitude], 14, { duration: 0.8 })}>Ubicar en el mapa</button>}
                {place.googleMapsUri && <a href={place.googleMapsUri} target="_blank" rel="noopener noreferrer">Ver en Google Maps ↗</a>}
                {place.slug && <button type="button" className="p03-map-tool-btn" onClick={() => onOpenDetailRef.current?.(place)}>Ver ficha RUTEA</button>}
              </article>)}
            </div>
            <small>El costo solo se marca como gratis o de pago cuando RUTEA tiene ese dato documentado. En los demás casos, confirma el precio con el lugar.</small>
          </>}
        </div>
      </section>

      <form className="p03-geocode-bar" onSubmit={runGeocode}>
        <label className="p03-search-input-wrap">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label="Buscar localidad en el mapa"
            placeholder="Ir a localidad (ej. Turrialba, Quepos, Nicoya, Cahuita)"
            value={geoQuery}
            onChange={(e) => setGeoQuery(e.target.value)}
          />
        </label>
        <button type="submit" className="p03-btn-pill">Ubicar</button>
      </form>

      {Boolean(geoResults.length) && (
        <div className="p03-geocode-results" aria-label="Resultados de geocodificación">
          {geoResults.map((feat) => (
            <button
              key={feat.id}
              type="button"
              className="p03-geocode-chip"
              onClick={() => mapRef.current?.flyTo([feat.latitude, feat.longitude], 12, { duration: 0.85 })}
            >
              {feat.name}
            </button>
          ))}
        </div>
      )}

      <div className="p03-leaflet-frame" role="region" aria-label="Lienzo de mapa interactivo">
        <div className="p03-map-floating-badge">
          <Compass size={14} aria-hidden="true" />
          <span>{viewState.lat.toFixed(3)}° N, {Math.abs(viewState.lon).toFixed(3)}° W</span>
        </div>

        <div ref={mapNodeRef} className="p03-leaflet-canvas" />

        <div className="p03-map-scale-badge" aria-hidden="true">
          <span>ESCALA {scaleInfo.ratioText} · {scaleInfo.label}</span>
          <div className="p03-scale-bar-track" style={{ width: `${scaleInfo.barWidth}px` }}>
            <span className="p03-scale-bar-seg" />
            <span className="p03-scale-bar-seg" />
            <span className="p03-scale-bar-seg" />
            <span className="p03-scale-bar-seg" />
          </div>
        </div>
      </div>

      <div className="p03-map-legend">
        <div className="p03-legend-items">
          <span><i className="p03-legend-dot p03-legend-dot--default" /> Destino</span>
          <span><i className="p03-legend-dot p03-legend-dot--free" /> Entrada gratuita</span>
          <span><i className="p03-legend-dot p03-legend-dot--access" /> Ley 7600 documentada</span>
        </div>
        <small>Mosaicos © MapTiler / OpenStreetMap</small>
      </div>

      {nearby && (
        <details className="p03-nearby-drawer" open>
          <summary>Fuentes externas en esta zona (OpenTripMap, Wikidata, Overpass)</summary>
          <div className="p03-nearby-grid">
            <article className="p03-nearby-card">
              <h3>OpenTripMap</h3>
              {nearby.opentripmap?.places?.length ? <ul>{nearby.opentripmap.places.slice(0, 6).map((p) => (
                <li key={p.xid}><a href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a> ({p.distanceMeters} m)</li>
              ))}</ul> : <p>Sin registros cercanos.</p>}
            </article>
            <article className="p03-nearby-card">
              <h3>Wikidata (Patrimonio)</h3>
              {nearby.wikidata?.length ? <ul>{nearby.wikidata.slice(0, 6).map((w) => (
                <li key={w.id}><a href={w.url} target="_blank" rel="noopener noreferrer">{w.label}</a> · {w.description}</li>
              ))}</ul> : <p>Sin registros para este filtro.</p>}
            </article>
            <article className="p03-nearby-card">
              <h3>Overpass (Accesibilidad OSM)</h3>
              {nearby.overpass?.length ? <ul>{nearby.overpass.slice(0, 6).map((o) => (
                <li key={o.osmId}><a href={o.url} target="_blank" rel="noopener noreferrer">{o.name}</a> {o.wheelchair ? `· silla de ruedas: ${o.wheelchair}` : ''}</li>
              ))}</ul> : <p>Sin nodos devueltos en este radio.</p>}
            </article>
          </div>
        </details>
      )}
    </section>
  )
}
