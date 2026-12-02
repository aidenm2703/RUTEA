import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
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
  { label: '1:15k', delta: 0.012, title: 'Escala local detallada' },
  { label: '1:50k', delta: 0.045, title: 'Escala cantonal' },
  { label: '1:250k', delta: 0.22, title: 'Escala regional' },
  { label: 'País', delta: 1.45, title: 'Vista completa de Costa Rica' },
]

const scaleStepsKm = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200]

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

function buildOsmEmbedUrl(latitude, longitude, zoomDelta) {
  const lonSpan = zoomDelta
  const latSpan = zoomDelta * 0.62
  const bounds = [
    (longitude - lonSpan).toFixed(5),
    (latitude - latSpan).toFixed(5),
    (longitude + lonSpan).toFixed(5),
    (latitude + latSpan).toFixed(5),
  ]
  const query = new URLSearchParams({
    bbox: bounds.join(','),
    layer: 'mapnik',
    marker: `${latitude},${longitude}`,
  })
  return `https://www.openstreetmap.org/export/embed.html?${query}`
}

function computeGraphicScale(latitude, zoomDelta, viewportPx) {
  const widthPx = Math.max(260, viewportPx || 680)
  const kmPerDegreeLon = 111.32 * Math.cos((latitude * Math.PI) / 180)
  const totalKm = 2 * zoomDelta * kmPerDegreeLon
  const kmPerPx = totalKm / widthPx
  const targetKm = kmPerPx * 110
  const barKm = scaleStepsKm.find((step) => step >= targetKm) ?? scaleStepsKm[scaleStepsKm.length - 1]
  const barPx = Math.max(54, Math.min(148, Math.round(barKm / kmPerPx)))
  // Relación cartográfica aproximada (96 DPI ≈ 3780 px/m)
  const rawRatio = Math.round(kmPerPx * 1000 * 3780)
  const roundedRatio =
    rawRatio >= 100000
      ? Math.round(rawRatio / 10000) * 10000
      : rawRatio >= 10000
        ? Math.round(rawRatio / 1000) * 1000
        : Math.max(1000, Math.round(rawRatio / 500) * 500)

  const label = barKm < 1 ? `${Math.round(barKm * 1000)} m` : `${barKm} km`
  const halfLabel =
    barKm < 1 ? `${Math.round((barKm * 1000) / 2)} m` : barKm === 1 ? '500 m' : `${barKm / 2} km`

  return {
    barPx,
    label,
    halfLabel,
    ratioText: `1:${roundedRatio.toLocaleString('es-CR')}`,
  }
}

export default function LiveMapSection({ onExplore, places = [], token = '' }) {
  const [activeRouteId, setActiveRouteId] = useState('volcanica')
  const [selectedPoint, setSelectedPoint] = useState(curatedRoutes[0].points[0])
  const [zoomDelta, setZoomDelta] = useState(0.045)
  const [mapQuery, setMapQuery] = useState('')
  const [showPinCard, setShowPinCard] = useState(true)
  const [remotePhoto, setRemotePhoto] = useState({ placeId: '', url: '' })
  const [viewportWidth, setViewportWidth] = useState(680)
  const viewportRef = useRef(null)

  const activeRoute = curatedRoutes.find((route) => route.id === activeRouteId) ?? curatedRoutes[0]

  useEffect(() => {
    const element = viewportRef.current
    if (!element || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect?.width
      if (nextWidth) setViewportWidth(nextWidth)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Índice unificado de todos los lugares con coordenadas reales (catálogo de Aiden + rutas curadas)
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

  // Puntos visibles en la lista lateral según búsqueda o ruta activa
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

  // Si hay sesión y el lugar seleccionado tiene google_place_id sin foto local, consulta foto real vía API de Aiden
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
        // Si Google Places no está configurado en local, se mantiene la foto local de respaldo
      }
    }
    loadGoogleThumbnail()
    return () => controller.abort()
  }, [selectedPoint, token])

  const activePhotoSrc =
    selectedPoint.placeId && remotePhoto.placeId === selectedPoint.placeId && remotePhoto.url
      ? remotePhoto.url
      : selectedPoint.photo?.src ?? photos.forest.src

  const mapEmbedUrl = buildOsmEmbedUrl(selectedPoint.latitude, selectedPoint.longitude, zoomDelta)
  const osmFullUrl = `https://www.openstreetmap.org/?mlat=${selectedPoint.latitude}&mlon=${selectedPoint.longitude}#map=14/${selectedPoint.latitude}/${selectedPoint.longitude}`
  const scale = computeGraphicScale(selectedPoint.latitude, zoomDelta, viewportWidth)

  function selectDestination(point, nextDelta = 0.03) {
    setSelectedPoint(point)
    setZoomDelta(nextDelta)
    setShowPinCard(true)
  }

  function handleSelectRoute(route) {
    setActiveRouteId(route.id)
    setMapQuery('')
    const catalogFirst = allSearchablePoints.find(
      (item) => item.fromCatalog && item.province === route.province,
    )
    selectDestination(catalogFirst ?? route.points[0], 0.045)
  }

  function handleMapSearchSubmit(event) {
    event.preventDefault()
    if (displayedPoints.length > 0) {
      selectDestination(displayedPoints[0], 0.022)
    }
  }

  function handleZoomIn() {
    setZoomDelta((value) => Math.max(0.006, Number((value * 0.55).toFixed(4))))
  }

  function handleZoomOut() {
    setZoomDelta((value) => Math.min(1.6, Number((value * 1.8).toFixed(4))))
  }

  return (
    <section id="que-es-rutea" className="notebook-page reveal">
      <div className="page-section-head">
        <div>
          <span className="craft-tag">Cartografía Viva · OpenStreetMap &amp; Escala Real</span>
          <h2>Explora Costa Rica en mapa vivo</h2>
          <p>
            Busca cualquier destino o elige una ruta: el mapa se ubica a escala real y muestra la foto del lugar junto al marcador.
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

        {/* Layout principal: Mapa OpenStreetMap con cuadrito de foto junto al pin + Escala real */}
        <div className="live-map-grid">
          <div className="live-map-viewport" ref={viewportRef}>
            <iframe
              key={mapEmbedUrl}
              className="live-osm-iframe"
              title={`Mapa interactivo de ${selectedPoint.name}`}
              src={mapEmbedUrl}
              loading="lazy"
            />

            {/* Cuadrito pequeño con foto del lugar al lado del punto dentro del mapa */}
            {showPinCard ? (
              <div className="live-map-pin-card glass-ivory" key={selectedPoint.id} role="status">
                <span className="pin-card-pointer" aria-hidden="true" />
                <div className="pin-card-thumb">
                  <img
                    src={activePhotoSrc}
                    alt={selectedPoint.name}
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="pin-card-info">
                  <span className="pin-card-badge">
                    <Camera size={11} aria-hidden="true" /> {selectedPoint.region}
                  </span>
                  <strong>{selectedPoint.name}</strong>
                  <small>
                    {selectedPoint.latitude.toFixed(4)}° N, {Math.abs(selectedPoint.longitude).toFixed(4)}° W
                  </small>
                </div>
                <button
                  type="button"
                  className="pin-card-close"
                  aria-label="Ocultar tarjeta de foto del marcador"
                  onClick={() => setShowPinCard(false)}
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="pin-card-reopen glass-forest"
                onClick={() => setShowPinCard(true)}
              >
                <Camera size={14} aria-hidden="true" />
                <span>Ver foto del punto</span>
              </button>
            )}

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
                  className={Math.abs(zoomDelta - preset.delta) < 0.006 ? 'is-active' : ''}
                  onClick={() => setZoomDelta(preset.delta)}
                >
                  {preset.label === 'País' && <Compass size={13} aria-hidden="true" />}
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            {/* Escala gráfica cartográfica real (km / m + relación 1:X) */}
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
                      onClick={() => selectDestination(point, 0.025)}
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
