import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Compass, EyeOff, LocateFixed, Minus, Plus, Radar, Search } from 'lucide-react'
import { api } from './services/api'
import { catalogPhoto } from './media'
import { categories } from './utils/catalog-filters'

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

function createAuthTileLayer(token) {
  const AuthTileLayer = L.TileLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement('img')
      tile.alt = ''
      tile.setAttribute('role', 'presentation')
      const { z, x, y } = coords
      const subdomain = ['a', 'b', 'c', 'd'][Math.abs(x + y) % 4]
      const fallbackUrl = `https://${subdomain}.basemaps.cartocdn.com/rastertiles/voyager/${z}/${x}/${y}.png`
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

export default function InteractiveMap({ token, places = [], routeGeometry = [], onSelectPlace, onOpenDetail, onHideMap, showSnitLayers = false }) {
  const mapNodeRef = useRef(null)
  const mapRef = useRef(null)
  const markersLayerRef = useRef(null)
  const routeLayerRef = useRef(null)
  const onSelectPlaceRef = useRef(onSelectPlace)
  const onOpenDetailRef = useRef(onOpenDetail)

  const [geoQuery, setGeoQuery] = useState('')
  const [geoResults, setGeoResults] = useState([])
  const [nearby, setNearby] = useState(null)
  const [busyNearby, setBusyNearby] = useState(false)
  const [selectedSlug, setSelectedSlug] = useState('')
  const [viewState, setViewState] = useState({ lat: CR_CENTER[0], lon: CR_CENTER[1], zoom: CR_ZOOM })

  useEffect(() => {
    onSelectPlaceRef.current = onSelectPlace
    onOpenDetailRef.current = onOpenDetail
  }, [onSelectPlace, onOpenDetail])

  const mappable = useMemo(
    () => places.filter((p) => p.latitude != null && p.longitude != null
      && Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude))).slice(0, 120),
    [places],
  )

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
      const modifier = isSelected ? 'p03-pin--selected' : isAccessible ? 'p03-pin--access' : isFree ? 'p03-pin--free' : ''
      const symbol = isAccessible ? '♿' : isFree ? '★' : '●'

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
  }, [mappable, selectedSlug])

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
