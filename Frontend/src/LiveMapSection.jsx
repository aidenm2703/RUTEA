import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Compass,
  Expand,
  ExternalLink,
  MapPin,
  Navigation,
  Route,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import Action from './Action'
import CollabMapOverlay from './CollabMapOverlay'
import WeatherCard from './WeatherCard'
import { api } from './services/api'
import { catalogPhoto, photos } from './media'

const curatedRoutes = [
  {
    id: 'volcanica',
    label: 'Ruta Volcánica',
    province: 'alajuela',
    activeText: 'Volcán Arenal ➔ Río Celeste ➔ Monteverde',
    roadStatus: 'Corredor Norte · Cartografía OpenStreetMap en vivo',
    points: [
      {
        id: 'arenal',
        name: 'Volcán Arenal',
        region: 'La Fortuna, Alajuela',
        meta: '1,633 m.s.n.m. · Parque Nacional',
        latitude: 10.4633,
        longitude: -84.7032,
        cantonCode: 210,
        photo: photos.volcano,
      },
      {
        id: 'rio-celeste',
        name: 'Río Celeste · Tenorio',
        region: 'Guatuso / Upala, Alajuela',
        meta: 'P.N. Volcán Tenorio',
        latitude: 10.7033,
        longitude: -84.9912,
        cantonCode: 215,
        photo: photos.forest,
      },
      {
        id: 'monteverde',
        name: 'Monteverde',
        region: 'Puntarenas · Bosque Nuboso',
        meta: '1,440 m.s.n.m.',
        latitude: 10.3023,
        longitude: -84.7952,
        cantonCode: 612,
        photo: photos.sloth,
      },
    ],
  },
  {
    id: 'caribe',
    label: 'Caribe Sur & Tortuguero',
    province: 'limon',
    activeText: 'Tortuguero ➔ Cahuita ➔ Puerto Viejo',
    roadStatus: 'Vertiente Caribe · Cartografía OpenStreetMap en vivo',
    points: [
      {
        id: 'tortuguero',
        name: 'P.N. Tortuguero',
        region: 'Pococí, Limón',
        meta: 'Canales fluviales y selva',
        latitude: 10.5432,
        longitude: -83.5024,
        cantonCode: 702,
        photo: photos.forest,
      },
      {
        id: 'cahuita',
        name: 'P.N. Cahuita',
        region: 'Talamanca, Limón',
        meta: 'Arrecife coralino y sendero costero',
        latitude: 9.7367,
        longitude: -82.8403,
        cantonCode: 704,
        photo: photos.beach,
      },
      {
        id: 'puerto-viejo',
        name: 'Puerto Viejo de Talamanca',
        region: 'Talamanca, Limón',
        meta: 'Cultura afrocaribeña y playas',
        latitude: 9.6558,
        longitude: -82.7539,
        cantonCode: 704,
        photo: photos.ginger,
      },
    ],
  },
  {
    id: 'pacifico',
    label: 'Pacífico & Osa',
    province: 'puntarenas',
    activeText: 'Manuel Antonio ➔ Finca 6 (Diquís) ➔ Osa',
    roadStatus: 'Costanera Sur · Cartografía OpenStreetMap en vivo',
    points: [
      {
        id: 'manuel-antonio',
        name: 'P.N. Manuel Antonio',
        region: 'Quepos, Puntarenas',
        meta: 'Pasarelas Ley 7600 · Pacífico Central',
        latitude: 9.3892,
        longitude: -84.1417,
        cantonCode: 606,
        photo: photos.beach,
      },
      {
        id: 'sitio-museo-finca-6-palmar-sur-de-osa',
        name: 'Sitio Museo Finca 6',
        region: 'Osa, Puntarenas',
        meta: 'Esferas del Diquís · UNESCO',
        latitude: 8.9108,
        longitude: -83.4769,
        cantonCode: 605,
        photo: catalogPhoto('sitio-museo-finca-6-palmar-sur-de-osa') ?? photos.sphere,
      },
      {
        id: 'el-avion-manuel-antonio',
        name: 'El Avión · Manuel Antonio',
        region: 'Quepos, Puntarenas',
        meta: 'Restaurante icónico con vista al mar',
        latitude: 9.4055,
        longitude: -84.1558,
        cantonCode: 606,
        photo: catalogPhoto('el-avion-manuel-antonio') ?? photos.beach,
      },
    ],
  },
  {
    id: 'valle-central',
    label: 'Valle Central & Cultura',
    province: 'san-jose',
    activeText: 'Museo Nacional ➔ Museo del Jade ➔ Parque de la Paz',
    roadStatus: 'Gran Área Metropolitana · Cartografía OpenStreetMap en vivo',
    points: [
      {
        id: 'museo-nacional-san-jose',
        name: 'Museo Nacional de Costa Rica',
        region: 'San José Centro',
        meta: 'Historia y mariposario',
        latitude: 9.9327,
        longitude: -84.0719,
        cantonCode: 101,
        photo: photos.national,
      },
      {
        id: 'museo-jade',
        name: 'Museo del Jade',
        region: 'San José Centro',
        meta: 'Cultura precolombina',
        latitude: 9.9331,
        longitude: -84.0728,
        cantonCode: 101,
        photo: photos.jade,
      },
      {
        id: 'osm-way-371504082',
        name: 'Parque de la Paz',
        region: 'San José',
        meta: 'Lago y áreas recreativas',
        latitude: 9.9145,
        longitude: -84.0724,
        cantonCode: 101,
        photo: catalogPhoto('osm-way-371504082') ?? photos.forest,
      },
    ],
  },
]

const scalePresets = [
  { label: '1:15k', zoom: 15, title: 'Escala local detallada' },
  { label: '1:50k', zoom: 13, title: 'Escala cantonal' },
  { label: '1:250k', zoom: 10, title: 'Escala regional' },
  { label: 'País', zoom: 8, title: 'Vista completa de Costa Rica' },
]

const scaleStepsMeters = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000]

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

function fallbackPhotoByCategory(category) {
  if (category === 'culture') return photos.national
  if (category === 'restaurant') return photos.ginger
  if (category === 'lodging') return photos.beach
  return photos.forest
}

function computeMercatorScale(latitude, zoom) {
  const metersPerPx = (156543.03392 * Math.cos((latitude * Math.PI) / 180)) / Math.pow(2, zoom)
  const targetMeters = metersPerPx * 112
  const barMeters =
    scaleStepsMeters.find((step) => step >= targetMeters) ?? scaleStepsMeters[scaleStepsMeters.length - 1]
  const barPx = Math.max(58, Math.min(148, Math.round(barMeters / metersPerPx)))
  const rawRatio = Math.round(metersPerPx * 3780)
  const roundedRatio =
    rawRatio >= 100000
      ? Math.round(rawRatio / 10000) * 10000
      : rawRatio >= 10000
        ? Math.round(rawRatio / 1000) * 1000
        : Math.max(1000, Math.round(rawRatio / 500) * 500)

  const formatDist = (meters) => (meters < 1000 ? `${Math.round(meters)} m` : `${meters / 1000} km`)

  return {
    barPx,
    label: formatDist(barMeters),
    halfLabel: formatDist(barMeters / 2),
    ratioText: `1:${roundedRatio.toLocaleString('es-CR')}`,
  }
}

function createPinIcon(isActive) {
  return L.divIcon({
    className: `rutea-map-pin-icon ${isActive ? 'is-active' : ''}`,
    html: '<span class="rutea-pin-halo"></span><span class="rutea-pin-core"></span>',
    iconSize: isActive ? [28, 28] : [20, 20],
    iconAnchor: isActive ? [14, 14] : [10, 10],
    popupAnchor: [0, -14],
  })
}

function createPopupElement(point, photoSrc) {
  const card = document.createElement('div')
  card.className = 'rutea-popup-card'

  const thumbWrap = document.createElement('div')
  thumbWrap.className = 'rutea-popup-thumb'
  const img = document.createElement('img')
  img.src = photoSrc
  img.alt = point.name
  img.referrerPolicy = 'no-referrer'
  thumbWrap.appendChild(img)

  const info = document.createElement('div')
  info.className = 'rutea-popup-info'

  const badge = document.createElement('span')
  badge.className = 'rutea-popup-region'
  badge.textContent = point.region || 'Costa Rica'

  const title = document.createElement('strong')
  title.className = 'rutea-popup-title'
  title.textContent = point.name

  const coords = document.createElement('small')
  coords.className = 'rutea-popup-coords'
  coords.textContent = `${point.latitude.toFixed(4)}° N, ${Math.abs(point.longitude).toFixed(4)}° W`

  info.append(badge, title, coords)
  card.append(thumbWrap, info)
  return card
}

export default function LiveMapSection({ onExplore, places = [], token = '' }) {
  const [activeRouteId, setActiveRouteId] = useState('volcanica')
  const [selectedPoint, setSelectedPoint] = useState(curatedRoutes[0].points[0])
  const [zoomLevel, setZoomLevel] = useState(13)
  const [mapCenterLat, setMapCenterLat] = useState(curatedRoutes[0].points[0].latitude)
  const [mapQuery, setMapQuery] = useState('')
  const [remotePhoto, setRemotePhoto] = useState({ placeId: '', url: '' })

  const mapViewportRef = useRef(null)
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersLayerRef = useRef(null)
  const markerMapRef = useRef(new Map())

  const activeRoute = curatedRoutes.find((route) => route.id === activeRouteId) ?? curatedRoutes[0]

  // Índice unificado de lugares con coordenadas reales (catálogo de Aiden + rutas curadas)
  const allSearchablePoints = useMemo(() => {
    const curatedAll = curatedRoutes.flatMap((route) =>
      route.points.map((point) => ({ ...point, province: route.province })),
    )
    const catalogAll = places
      .filter(
        (place) =>
          place.latitude != null &&
          place.longitude != null &&
          Number.isFinite(Number(place.latitude)) &&
          Number.isFinite(Number(place.longitude)),
      )
      .map((place) => ({
        id: place.slug,
        name: place.name,
        region: place.province,
        province: place.province_slug,
        meta: place.subtype || place.category || 'Catálogo RUTEA',
        latitude: Number(place.latitude),
        longitude: Number(place.longitude),
        cantonCode: place.canton_code,
        placeId: place.google_place_id,
        photo: catalogPhoto(place.slug) ?? fallbackPhotoByCategory(place.category),
        hasVerifiedLocalPhoto: Boolean(catalogPhoto(place.slug)),
        fromCatalog: true,
      }))

    const seen = new Set()
    const merged = []
    for (const item of [...catalogAll, ...curatedAll]) {
      const key = normalizeText(item.name)
      if (!seen.has(key)) {
        seen.add(key)
        merged.push(item)
      }
    }
    return merged
  }, [places])

  // Puntos visibles según búsqueda o ruta activa
  const displayedPoints = useMemo(() => {
    const q = normalizeText(mapQuery)
    if (q) {
      return allSearchablePoints
        .filter((item) => normalizeText(`${item.name} ${item.region} ${item.meta}`).includes(q))
        .slice(0, 8)
    }

    const catalogMatches = allSearchablePoints
      .filter((item) => item.fromCatalog && item.province === activeRoute.province)
      .slice(0, 6)

    return catalogMatches.length > 0 ? catalogMatches : activeRoute.points
  }, [activeRoute, allSearchablePoints, mapQuery])

  // Foto en vivo vía API de Aiden cuando hay sesión y google_place_id
  useEffect(() => {
    if (!token || !selectedPoint?.placeId || selectedPoint.hasVerifiedLocalPhoto) return undefined
    const controller = new AbortController()
    async function loadGoogleThumbnail() {
      try {
        const { photos: list } = await api(`places/${encodeURIComponent(selectedPoint.placeId)}/photos`, {
          token,
          signal: controller.signal,
        })
        const first = list?.[0]
        if (!first || controller.signal.aborted) return
        const query = new URLSearchParams({ name: first.name, w: '400' })
        const { url } = await api(`places/photo?${query}`, {
          token,
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })
        if (!controller.signal.aborted && url) {
          setRemotePhoto({ placeId: selectedPoint.placeId, url })
        }
      } catch {
        // Respaldo con foto local de RUTEA
      }
    }
    loadGoogleThumbnail()
    return () => controller.abort()
  }, [selectedPoint, token])

  // Inicializar mapa Leaflet real con teselas de OpenStreetMap
  useEffect(() => {
    const container = mapContainerRef.current
    if (!container || mapInstanceRef.current) return undefined

    const map = L.map(container, {
      center: [curatedRoutes[0].points[0].latitude, curatedRoutes[0].points[0].longitude],
      zoom: 13,
      minZoom: 7,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: true,
    })

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
    }).addTo(map)

    const layer = L.layerGroup().addTo(map)
    mapInstanceRef.current = map
    markersLayerRef.current = layer

    const syncViewState = () => {
      setZoomLevel(map.getZoom())
      setMapCenterLat(map.getCenter().lat)
    }

    map.on('zoomend', syncViewState)
    map.on('moveend', syncViewState)

    return () => {
      map.off('zoomend', syncViewState)
      map.off('moveend', syncViewState)
      map.remove()
      mapInstanceRef.current = null
      markersLayerRef.current = null
    }
  }, [])

  // Sincronizar marcadores y Popup con foto anclado físicamente al punto del mapa
  useEffect(() => {
    const map = mapInstanceRef.current
    const layer = markersLayerRef.current
    if (!map || !layer) return

    layer.clearLayers()
    markerMapRef.current.clear()

    const pointsToDraw = displayedPoints.some((p) => p.id === selectedPoint.id)
      ? displayedPoints
      : [selectedPoint, ...displayedPoints]

    for (const point of pointsToDraw) {
      const isSelected = point.id === selectedPoint.id
      const photoSrc =
        isSelected && point.placeId && remotePhoto.placeId === point.placeId && remotePhoto.url
          ? remotePhoto.url
          : point.photo?.src ?? photos.forest.src

      const marker = L.marker([point.latitude, point.longitude], {
        icon: createPinIcon(isSelected),
        zIndexOffset: isSelected ? 400 : 100,
      })

      const popupContent = createPopupElement(point, photoSrc)
      marker.bindPopup(popupContent, {
        className: 'rutea-leaflet-popup',
        maxWidth: 300,
        minWidth: 230,
        closeButton: true,
        autoPan: true,
        autoPanPadding: [24, 56],
      })

      marker.on('click', () => {
        setSelectedPoint(point)
      })

      marker.addTo(layer)
      markerMapRef.current.set(point.id, marker)
    }

    const activeMarker = markerMapRef.current.get(selectedPoint.id)
    if (activeMarker) {
      activeMarker.openPopup()
    }
  }, [displayedPoints, remotePhoto, selectedPoint])

  const osmFullUrl = `https://www.openstreetmap.org/?mlat=${selectedPoint.latitude}&mlon=${selectedPoint.longitude}#map=${zoomLevel}/${selectedPoint.latitude}/${selectedPoint.longitude}`
  const scale = computeMercatorScale(mapCenterLat, zoomLevel)

  function flyToPoint(point, nextZoom = 13) {
    setSelectedPoint(point)
    const map = mapInstanceRef.current
    if (map) {
      map.flyTo([point.latitude, point.longitude], nextZoom, { duration: 0.85 })
    } else {
      setZoomLevel(nextZoom)
      setMapCenterLat(point.latitude)
    }
  }

  function handleSelectRoute(route) {
    setActiveRouteId(route.id)
    setMapQuery('')
    const catalogFirst = allSearchablePoints.find(
      (item) => item.fromCatalog && item.province === route.province,
    )
    flyToPoint(catalogFirst ?? route.points[0], 12)
  }

  function handleMapSearchSubmit(event) {
    event.preventDefault()
    if (displayedPoints.length > 0) {
      flyToPoint(displayedPoints[0], 14)
    }
  }

  function handleZoomIn() {
    mapInstanceRef.current?.zoomIn()
  }

  function handleZoomOut() {
    mapInstanceRef.current?.zoomOut()
  }

  function handleSetScaleZoom(targetZoom) {
    const map = mapInstanceRef.current
    if (!map) return
    if (targetZoom <= 8) {
      map.flyTo([9.93, -84.08], targetZoom, { duration: 0.75 })
    } else {
      map.flyTo([selectedPoint.latitude, selectedPoint.longitude], targetZoom, { duration: 0.65 })
    }
  }

  return (
    <section id="que-es-rutea" className="notebook-page reveal">
      <div className="page-section-head">
        <div>
          <span className="craft-tag">Cartografía Viva · OpenStreetMap &amp; Escala Real</span>
          <h2>Explora Costa Rica en mapa vivo</h2>
          <p>
            Arrastra o acerca el mapa libremente: la tarjeta con foto permanece anclada al marcador y la escala se actualiza en vivo.
          </p>
        </div>

        <div className="route-switcher" role="tablist" aria-label="Regiones y rutas en mapa">
          {curatedRoutes.map((route) => (
            <button
              key={route.id}
              type="button"
              role="tab"
              aria-selected={!mapQuery && route.id === activeRoute.id}
              className={!mapQuery && route.id === activeRoute.id ? 'is-active' : ''}
              onClick={() => handleSelectRoute(route)}
            >
              {route.label}
            </button>
          ))}
        </div>
      </div>

      <div className="folded-map-canvas live-map-shell">
        {/* Barra superior: Buscador de ubicaciones + Telemetría */}
        <div className="map-search-header">
          <form className="map-live-search glass-ivory" onSubmit={handleMapSearchSubmit}>
            <Search size={17} aria-hidden="true" />
            <input
              aria-label="Buscar lugar o ubicación en el mapa vivo"
              placeholder="Buscar lugar en el mapa (ej. Arenal, Manuel Antonio, Finca 6, Museo del Jade...)"
              value={mapQuery}
              onChange={(event) => setMapQuery(event.target.value)}
            />
            {mapQuery && (
              <button
                type="button"
                className="map-search-clear"
                aria-label="Limpiar búsqueda en el mapa"
                onClick={() => setMapQuery('')}
              >
                <X size={15} />
              </button>
            )}
            <button type="submit" className="map-search-go">
              Ubicar
            </button>
          </form>

          <div className="map-pill map-pill-status glass-ivory">
            <Route size={14} aria-hidden="true" />
            <span>
              {selectedPoint.fromCatalog
                ? 'Catálogo RUTEA · Coordenadas verificadas'
                : activeRoute.roadStatus}
            </span>
          </div>
        </div>

        {/* Layout principal: Mapa Leaflet interactivo + Panel lateral */}
        <div className="live-map-grid">
          <div ref={mapViewportRef} className="live-map-viewport">
            <div
              ref={mapContainerRef}
              className="live-leaflet-canvas"
              role="application"
              aria-label={`Mapa interactivo de Costa Rica centrado en ${selectedPoint.name}`}
            />
            <CollabMapOverlay
              viewportRef={mapViewportRef}
              routeLabel={activeRoute.label}
              selectedName={selectedPoint.name}
            />

            {/* Barra de controles de zoom y escalas rápidas */}
            <div className="live-map-toolbar glass-forest" aria-label="Controles de escala y acercamiento">
              <button type="button" onClick={handleZoomIn} title="Acercar" aria-label="Acercar mapa">
                <ZoomIn size={15} />
              </button>
              <button type="button" onClick={handleZoomOut} title="Alejar" aria-label="Alejar mapa">
                <ZoomOut size={15} />
              </button>
              <span className="toolbar-divider" aria-hidden="true" />
              {scalePresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  title={preset.title}
                  className={zoomLevel === preset.zoom ? 'is-active' : ''}
                  onClick={() => handleSetScaleZoom(preset.zoom)}
                >
                  {preset.label === 'País' && <Compass size={13} aria-hidden="true" />}
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            {/* Escala gráfica cartográfica real en vivo */}
            <div className="live-map-scale glass-ivory" aria-label={`Escala del mapa ${scale.ratioText}`}>
              <div className="scale-top-row">
                <span className="scale-title">ESCALA {scale.ratioText}</span>
                <span className="scale-distance">{scale.label}</span>
              </div>
              <div className="scale-ruler" style={{ width: `${scale.barPx}px` }}>
                <span className="scale-seg-dark" />
                <span className="scale-seg-light" />
                <span className="scale-seg-dark" />
                <span className="scale-seg-light" />
              </div>
              <div className="scale-ticks" style={{ width: `${scale.barPx}px` }}>
                <span>0</span>
                <span>{scale.halfLabel}</span>
                <span>{scale.label}</span>
              </div>
            </div>
          </div>

          {/* Panel lateral táctil: Resultados / Puntos de la ruta + Inspector real */}
          <aside className="live-map-sidebar glass-ivory" aria-label="Lugares e inspector de coordenadas">
            <div className="inspector-head">
              <span className="inspector-label">
                {mapQuery ? 'Resultados en mapa' : 'Puntos de la ruta'}
              </span>
              <span className="edition-chip">{displayedPoints.length} lugares</span>
            </div>

            <div className="live-map-points" role="listbox" aria-label="Elegir destino en el mapa">
              {displayedPoints.length === 0 ? (
                <p className="map-empty-msg">
                  No encontramos coincidencias con «{mapQuery}». Prueba con Arenal, Tortuguero, Manuel Antonio o San José.
                </p>
              ) : (
                displayedPoints.map((point) => {
                  const isSelected = point.id === selectedPoint.id
                  return (
                    <button
                      key={point.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`live-point-btn ${isSelected ? 'is-selected' : ''}`}
                      data-pointer-photo={point.photo?.src ?? photos.forest.src}
                      data-pointer-title={point.name}
                      data-pointer-sub={point.region}
                      onClick={() => flyToPoint(point, 14)}
                    >
                      <img
                        className="live-point-thumb"
                        src={point.photo?.src ?? photos.forest.src}
                        alt=""
                        loading="lazy"
                      />
                      <span>
                        <strong>{point.name}</strong>
                        <small>{point.meta}</small>
                      </span>
                    </button>
                  )
                })
              )}
            </div>

            <div className="live-point-detail">
              <div className="inspector-head">
                <span className="inspector-label">Destino en foco</span>
                <span className="folio-code">
                  <MapPin size={11} aria-hidden="true" /> {selectedPoint.latitude.toFixed(4)}° N,{' '}
                  {Math.abs(selectedPoint.longitude).toFixed(4)}° W
                </span>
              </div>
              <h4>{selectedPoint.name}</h4>
              <p>{selectedPoint.region}</p>

              {token && selectedPoint.cantonCode && (
                <div className="live-map-weather">
                  <WeatherCard key={selectedPoint.cantonCode} canton={selectedPoint.cantonCode} token={token} />
                </div>
              )}

              <div className="live-point-actions">
                <Action
                  kind="directions"
                  destination={`${selectedPoint.latitude},${selectedPoint.longitude}`}
                  placeId={selectedPoint.placeId}
                >
                  Cómo llegar
                </Action>
                <a className="rutea-action" href={osmFullUrl} target="_blank" rel="noopener noreferrer">
                  OpenStreetMap <ExternalLink size={15} aria-hidden="true" />
                </a>
              </div>
            </div>
          </aside>
        </div>

        {/* Pie del mapa con atribución OpenStreetMap y acceso al catálogo */}
        <div className="map-bottom-bar glass-ivory">
          <div className="map-legend">
            <span>
              <Navigation size={13} aria-hidden="true" />
              Datos cartográficos ©{' '}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                OpenStreetMap
              </a>
            </span>
          </div>
          <button
            type="button"
            className="map-open-btn"
            onClick={() =>
              onExplore(
                mapQuery.trim()
                  ? { search: mapQuery.trim() }
                  : { province: selectedPoint.province || activeRoute.province },
              )
            }
          >
            <Expand size={15} aria-hidden="true" />
            <span>Explorar {mapQuery.trim() ? `«${mapQuery.trim()}»` : activeRoute.label} en catálogo</span>
          </button>
        </div>
      </div>
    </section>
  )
}
