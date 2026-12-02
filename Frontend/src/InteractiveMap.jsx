import { useEffect, useState } from 'react'
import { Compass, MapPin, Minus, Plus, Search } from 'lucide-react'
import { api } from './services/api'

const TILE_SIZE = 256
const GRID = 3

function latLonToTile(lat, lon, zoom) {
  const n = 2 ** zoom
  const x = ((lon + 180) / 360) * n
  const latRad = (lat * Math.PI) / 180
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  return { x, y }
}

export default function InteractiveMap({ token, places = [], routeGeometry = [], onSelectPlace }) {
  const [center, setCenter] = useState({ lat: 9.9333, lon: -84.0833 })
  const [zoom, setZoom] = useState(8)
  const [tiles, setTiles] = useState([])
  const [geoQuery, setGeoQuery] = useState('')
  const [geoResults, setGeoResults] = useState([])
  const [selected, setSelected] = useState(null)
  const [nearby, setNearby] = useState(null)
  const [busyNearby, setBusyNearby] = useState(false)

  const centerTile = latLonToTile(center.lat, center.lon, zoom)
  const baseX = Math.floor(centerTile.x) - 1
  const baseY = Math.floor(centerTile.y) - 1
  const maxTile = 2 ** zoom

  useEffect(() => {
    let active = true
    const createdUrls = []
    async function loadTiles() {
      const requests = []
      for (let dy = 0; dy < GRID; dy++) {
        for (let dx = 0; dx < GRID; dx++) {
          const tx = baseX + dx
          const ty = baseY + dy
          if (tx < 0 || ty < 0 || tx >= maxTile || ty >= maxTile) continue
          requests.push(
            fetch(`/api/explore/tiles/${zoom}/${tx}/${ty}`, {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then((r) => (r.ok ? r.blob() : null))
              .then((blob) => {
                if (!blob) return null
                const url = URL.createObjectURL(blob)
                createdUrls.push(url)
                return { key: `${zoom}-${tx}-${ty}`, dx, dy, url }
              })
              .catch(() => null),
          )
        }
      }
      const loaded = (await Promise.all(requests)).filter(Boolean)
      if (active) setTiles(loaded)
    }
    if (token) loadTiles()
    return () => {
      active = false
      createdUrls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [token, zoom, baseX, baseY, maxTile])

  const project = (lat, lon) => {
    const t = latLonToTile(lat, lon, zoom)
    const leftPct = ((t.x - baseX) / GRID) * 100
    const topPct = ((t.y - baseY) / GRID) * 100
    return { leftPct, topPct, visible: leftPct >= 0 && leftPct <= 100 && topPct >= 0 && topPct <= 100 }
  }

  async function runGeocode(event) {
    event.preventDefault()
    if (geoQuery.trim().length < 2) return
    try {
      const data = await api(`explore/geocode?q=${encodeURIComponent(geoQuery.trim())}`, { token })
      setGeoResults(data.features ?? [])
      if (data.features?.[0]?.latitude != null) {
        setCenter({ lat: data.features[0].latitude, lon: data.features[0].longitude })
        setZoom(12)
      }
    } catch {
      setGeoResults([])
    }
  }

  async function inspectNearby() {
    setBusyNearby(true)
    try {
      const data = await api(`explore/nearby?lat=${center.lat}&lon=${center.lon}&q=${encodeURIComponent(geoQuery.trim())}`, { token })
      setNearby(data)
    } catch {
      setNearby(null)
    } finally {
      setBusyNearby(false)
    }
  }

  const mappable = places.filter((p) => p.latitude != null && p.longitude != null).slice(0, 60)
  const routePoints = routeGeometry
    .map(([lon, lat]) => project(lat, lon))
    .map(({ leftPct, topPct }) => `${leftPct},${topPct}`)
    .join(' ')

  return (
    <section className="panel interactive-map-panel" aria-label="Mapa interactivo de Costa Rica">
      <div className="section-title">
        <h2><Compass size={20} aria-hidden="true" /> Mapa interactivo de destinos</h2>
        <div className="place-actions">
          <button type="button" className="secondary" aria-label="Acercar mapa" onClick={() => setZoom((z) => Math.min(15, z + 1))}><Plus size={16} /></button>
          <button type="button" className="secondary" aria-label="Alejar mapa" onClick={() => setZoom((z) => Math.max(7, z - 1))}><Minus size={16} /></button>
          <button type="button" className="secondary" onClick={() => { setCenter({ lat: 9.9333, lon: -84.0833 }); setZoom(8) }}>Centrar CR</button>
          <button type="button" className="secondary" disabled={busyNearby} onClick={inspectNearby}>
            {busyNearby ? 'Consultando zona…' : 'Explorar atractivos cercanos'}
          </button>
        </div>
      </div>

      <form className="filter-bar" onSubmit={runGeocode}>
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <input aria-label="Buscar localidad en el mapa" placeholder="Ir a localidad (ej. Turrialba, Quepos, Nicoya)" value={geoQuery} onChange={(e) => setGeoQuery(e.target.value)} />
        </label>
        <button type="submit" className="secondary">Ubicar</button>
      </form>

      {Boolean(geoResults.length) && (
        <div className="place-actions" aria-label="Resultados de geocodificación">
          {geoResults.map((feat) => (
            <button key={feat.id} type="button" className="secondary" onClick={() => {
              setCenter({ lat: feat.latitude, lon: feat.longitude })
              setZoom(12)
            }}>{feat.name}</button>
          ))}
        </div>
      )}

      <div className="interactive-map-viewport" role="region" aria-label="Lienzo de mapa">
        <div className="interactive-map-grid" style={{ width: `${GRID * TILE_SIZE}px`, height: `${GRID * TILE_SIZE}px` }}>
          {tiles.map((t) => (
            <img key={t.key} src={t.url} alt="" draggable={false} style={{
              position: 'absolute',
              left: `${(t.dx / GRID) * 100}%`,
              top: `${(t.dy / GRID) * 100}%`,
              width: `${100 / GRID}%`,
              height: `${100 / GRID}%`,
            }} />
          ))}
          {routePoints && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="interactive-map-route" aria-hidden="true">
              <polyline fill="none" stroke="#1d5947" strokeWidth="1.2" points={routePoints} />
            </svg>
          )}
          {mappable.map((place) => {
            const pos = project(Number(place.latitude), Number(place.longitude))
            if (!pos.visible) return null
            const isFree = place.services?.includes('free')
            const isAccessible = Boolean(place.accessibility_features?.length)
            return (
              <button
                key={place.slug}
                type="button"
                className={`map-pin ${isFree ? 'map-pin-free' : ''} ${isAccessible ? 'map-pin-access' : ''}`}
                style={{ left: `${pos.leftPct}%`, top: `${pos.topPct}%` }}
                title={`${place.name}${isFree ? ' (Gratuito)' : ''}${isAccessible ? ' (Accesibilidad documentada)' : ''}`}
                onClick={() => {
                  setSelected(place)
                  setCenter({ lat: Number(place.latitude), lon: Number(place.longitude) })
                }}
              >
                <MapPin size={14} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      </div>

      <div className="map-legend">
        <span><i className="dot dot-default" /> Destino</span>
        <span><i className="dot dot-free" /> Entrada gratuita</span>
        <span><i className="dot dot-access" /> Accesibilidad documentada</span>
        <small>Mosaicos © MapTiler / OpenStreetMap</small>
      </div>

      {selected && (
        <div className="field-note" role="status">
          <strong>{selected.name}</strong>
          <p>{selected.address || selected.province} · {selected.subtype || selected.category}</p>
          {onSelectPlace && <button type="button" className="secondary" onClick={() => onSelectPlace(selected)}>Filtrar ficha</button>}
        </div>
      )}

      {nearby && (
        <details open>
          <summary>Fuentes externas en esta zona (OpenTripMap, Wikidata, Overpass)</summary>
          <div className="card-grid">
            <article className="panel">
              <h3>OpenTripMap</h3>
              {nearby.opentripmap?.places?.length ? <ul>{nearby.opentripmap.places.slice(0, 6).map((p) => (
                <li key={p.xid}><a href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a> ({p.distanceMeters} m)</li>
              ))}</ul> : <p>Sin registros cercanos.</p>}
            </article>
            <article className="panel">
              <h3>Wikidata (Patrimonio)</h3>
              {nearby.wikidata?.length ? <ul>{nearby.wikidata.slice(0, 6).map((w) => (
                <li key={w.id}><a href={w.url} target="_blank" rel="noopener noreferrer">{w.label}</a> · {w.description}</li>
              ))}</ul> : <p>Sin registros para este filtro.</p>}
            </article>
            <article className="panel">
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
