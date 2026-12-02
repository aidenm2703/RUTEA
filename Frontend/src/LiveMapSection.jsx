import { useMemo, useState } from 'react'
import { Compass, Expand, ExternalLink, MapPin, Navigation, Route, ZoomIn, ZoomOut } from 'lucide-react'
import Action from './Action'
import WeatherCard from './WeatherCard'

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
      },
      {
        id: 'rio-celeste',
        name: 'Río Celeste · Tenorio',
        region: 'Guatuso / Upala, Alajuela',
        meta: 'P.N. Volcán Tenorio',
        latitude: 10.7033,
        longitude: -84.9912,
        cantonCode: 215,
      },
      {
        id: 'monteverde',
        name: 'Monteverde',
        region: 'Puntarenas · Bosque Nuboso',
        meta: '1,440 m.s.n.m.',
        latitude: 10.3023,
        longitude: -84.7952,
        cantonCode: 612,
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
      },
      {
        id: 'cahuita',
        name: 'P.N. Cahuita',
        region: 'Talamanca, Limón',
        meta: 'Arrecife coralino y sendero costero',
        latitude: 9.7367,
        longitude: -82.8403,
        cantonCode: 704,
      },
      {
        id: 'puerto-viejo',
        name: 'Puerto Viejo de Talamanca',
        region: 'Talamanca, Limón',
        meta: 'Cultura afrocaribeña y playas',
        latitude: 9.6558,
        longitude: -82.7539,
        cantonCode: 704,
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
      },
      {
        id: 'finca-6',
        name: 'Sitio Museo Finca 6',
        region: 'Osa, Puntarenas',
        meta: 'Esferas del Diquís · UNESCO',
        latitude: 8.9108,
        longitude: -83.4769,
        cantonCode: 605,
      },
      {
        id: 'corcovado',
        name: 'Península de Osa',
        region: 'Osa, Puntarenas',
        meta: 'Alta biodiversidad tropical',
        latitude: 8.5378,
        longitude: -83.5882,
        cantonCode: 605,
      },
    ],
  },
  {
    id: 'valle-central',
    label: 'Valle Central & Cultura',
    province: 'san-jose',
    activeText: 'Museo Nacional ➔ Museo del Jade ➔ Volcán Barva',
    roadStatus: 'Gran Área Metropolitana · Cartografía OpenStreetMap en vivo',
    points: [
      {
        id: 'museo-nacional',
        name: 'Museo Nacional de Costa Rica',
        region: 'San José Centro',
        meta: 'Historia y mariposario',
        latitude: 9.9327,
        longitude: -84.0719,
        cantonCode: 101,
      },
      {
        id: 'museo-jade',
        name: 'Museo del Jade',
        region: 'San José Centro',
        meta: 'Cultura precolombina',
        latitude: 9.9331,
        longitude: -84.0728,
        cantonCode: 101,
      },
      {
        id: 'barva',
        name: 'Volcán Barva',
        region: 'Barva, Heredia',
        meta: '2,906 m.s.n.m. · Bosque nuboso',
        latitude: 10.135,
        longitude: -84.1011,
        cantonCode: 402,
      },
    ],
  },
]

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

export default function LiveMapSection({ onExplore, places = [], token = '' }) {
  const [activeRouteId, setActiveRouteId] = useState('volcanica')
  const [selectedPointId, setSelectedPointId] = useState('arenal')
  const [zoomDelta, setZoomDelta] = useState(0.06)

  const activeRoute = curatedRoutes.find((route) => route.id === activeRouteId) ?? curatedRoutes[0]

  const routePoints = useMemo(() => {
    const catalogMatches = places
      .filter(
        (place) =>
          place.province_slug === activeRoute.province &&
          place.latitude != null &&
          place.longitude != null &&
          Number.isFinite(Number(place.latitude)) &&
          Number.isFinite(Number(place.longitude)),
      )
      .slice(0, 6)
      .map((place) => ({
        id: place.slug,
        name: place.name,
        region: place.province,
        meta: place.subtype || place.category || 'Catálogo RUTEA',
        latitude: Number(place.latitude),
        longitude: Number(place.longitude),
        cantonCode: place.canton_code,
        placeId: place.google_place_id,
        fromCatalog: true,
      }))

    return catalogMatches.length > 0 ? catalogMatches : activeRoute.points
  }, [activeRoute, places])

  const selectedPoint = routePoints.find((item) => item.id === selectedPointId) ?? routePoints[0]

  const mapEmbedUrl = buildOsmEmbedUrl(selectedPoint.latitude, selectedPoint.longitude, zoomDelta)
  const osmFullUrl = `https://www.openstreetmap.org/?mlat=${selectedPoint.latitude}&mlon=${selectedPoint.longitude}#map=13/${selectedPoint.latitude}/${selectedPoint.longitude}`

  function handleSelectRoute(route) {
    setActiveRouteId(route.id)
    setSelectedPointId(route.points[0].id)
    setZoomDelta(0.06)
  }

  function handleZoomIn() {
    setZoomDelta((value) => Math.max(0.008, Number((value * 0.55).toFixed(4))))
  }

  function handleZoomOut() {
    setZoomDelta((value) => Math.min(1.6, Number((value * 1.8).toFixed(4))))
  }

  function handleCountryView() {
    setZoomDelta(1.45)
  }

  return (
    <section id="que-es-rutea" className="notebook-page reveal">
      <div className="page-section-head">
        <div>
          <span className="craft-tag">Cartografía Viva · OpenStreetMap &amp; API RUTEA</span>
          <h2>Explora Costa Rica en mapa vivo</h2>
          <p>
            Mapa interactivo real con coordenadas verificadas, rutas por región y acceso directo a cómo llegar.
          </p>
        </div>

        <div className="route-switcher" role="tablist" aria-label="Regiones y rutas en mapa">
          {curatedRoutes.map((route) => (
            <button
              key={route.id}
              type="button"
              role="tab"
              aria-selected={route.id === activeRoute.id}
              className={route.id === activeRoute.id ? 'is-active' : ''}
              onClick={() => handleSelectRoute(route)}
            >
              {route.label}
            </button>
          ))}
        </div>
      </div>

      <div className="folded-map-canvas live-map-shell">
        {/* Barra superior de telemetría */}
        <div className="map-top-pills">
          <div className="map-pill glass-ivory">
            <Route size={15} aria-hidden="true" />
            <strong>{activeRoute.activeText}</strong>
          </div>
          <div className="map-pill map-pill-status glass-ivory">
            <span className="live-dot" aria-hidden="true" />
            <span>
              {selectedPoint.fromCatalog
                ? 'Conectado a coordenadas del catálogo RUTEA'
                : activeRoute.roadStatus}
            </span>
          </div>
        </div>

        {/* Layout principal: Mapa OpenStreetMap interactivo + Panel Inspector */}
        <div className="live-map-grid">
          <div className="live-map-viewport">
            <iframe
              key={mapEmbedUrl}
              className="live-osm-iframe"
              title={`Mapa interactivo de ${selectedPoint.name}`}
              src={mapEmbedUrl}
              loading="lazy"
            />

            <div className="live-map-toolbar glass-forest" aria-label="Controles de acercamiento del mapa">
              <button type="button" onClick={handleZoomIn} title="Acercar mapa" aria-label="Acercar mapa">
                <ZoomIn size={16} />
              </button>
              <button type="button" onClick={handleZoomOut} title="Alejar mapa" aria-label="Alejar mapa">
                <ZoomOut size={16} />
              </button>
              <button type="button" onClick={handleCountryView} title="Ver todo Costa Rica" aria-label="Ver todo Costa Rica">
                <Compass size={16} />
                <span>Costa Rica</span>
              </button>
            </div>
          </div>

          {/* Panel lateral táctil: Puntos de la ruta + Inspector real */}
          <aside className="live-map-sidebar glass-ivory" aria-label="Puntos e inspector de coordenadas">
            <div className="inspector-head">
              <span className="inspector-label">Puntos de la ruta</span>
              <span className="edition-chip">{routePoints.length} marcadores</span>
            </div>

            <div className="live-map-points" role="listbox" aria-label="Elegir destino en el mapa">
              {routePoints.map((point) => {
                const isSelected = point.id === selectedPoint.id
                return (
                  <button
                    key={point.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`live-point-btn ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => {
                      setSelectedPointId(point.id)
                      setZoomDelta(0.03)
                    }}
                  >
                    <MapPin size={16} aria-hidden="true" />
                    <span>
                      <strong>{point.name}</strong>
                      <small>{point.meta}</small>
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="live-point-detail">
              <div className="inspector-head">
                <span className="inspector-label">Destino seleccionado</span>
                <span className="folio-code">
                  {selectedPoint.latitude.toFixed(4)}° N, {Math.abs(selectedPoint.longitude).toFixed(4)}° W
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
                <a
                  className="rutea-action"
                  href={osmFullUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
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
            onClick={() => onExplore({ province: activeRoute.province })}
          >
            <Expand size={15} aria-hidden="true" />
            <span>Explorar {activeRoute.label} en catálogo</span>
          </button>
        </div>
      </div>
    </section>
  )
}
