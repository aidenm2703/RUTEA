import { useEffect, useRef, useState } from 'react'
import boundaries from './data/costa-rica-provinces.json'

const width = 720
const height = 405
const polygons = (geometry) => geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
const slug = (name) => name.replace('Provincia ', '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(' ', '-')
const point = ([lon, lat]) => [24 + (lon + 86.25) * 172, 28 + (11.34 - lat) * 115]
const formatter = new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeZone: 'UTC' })

export default function ProvinceMap({ provinces, visits, formatVisit }) {
  const [selected, setSelected] = useState('')
  const canvas = useRef(null)
  const paths = useRef([])
  const visited = new Set(visits.map(({ province_slug }) => province_slug))
  const progress = [...visited].sort().join(',')
  const selectedVisits = visits.filter((visit) => visit.province_slug === selected)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const visited = new Set(progress.split(','))
    ctx.clearRect(0, 0, width, height)
    paths.current = boundaries.features.map(({ geometry, properties }) => {
      const id = slug(properties.name)
      const path = new Path2D()
      for (const rings of polygons(geometry)) {
        for (const ring of rings) {
          ring.forEach((coord, index) => {
            const [x, y] = point(coord)
            if (index === 0) path.moveTo(x, y)
            else path.lineTo(x, y)
          })
          path.closePath()
        }
      }
      ctx.fillStyle = id === selected ? '#e3bc60' : visited.has(id) ? '#397657' : '#d5dfca'
      ctx.strokeStyle = '#fffdf7'
      ctx.lineWidth = 2
      ctx.fill(path, 'evenodd')
      ctx.stroke(path)
      return { id, path }
    })
  }, [progress, selected])

  function selectAt(event) {
    const element = event.currentTarget
    const box = element.getBoundingClientRect()
    const x = (event.clientX - box.left) * width / box.width
    const y = (event.clientY - box.top) * height / box.height
    const context = element.getContext('2d')
    const match = paths.current.find(({ path }) => context.isPointInPath(path, x, y, 'evenodd'))
    if (match) setSelected(match.id)
  }

  return <section className="panel province-map" aria-label="Mapa de tu recorrido">
    <h2>Tu mapa de Costa Rica</h2>
    <p>{visited.size} de {provinces.length || 7} provincias recorridas. Elige una para ver sus visitas.</p>
    <div className="province-map-layout">
      <canvas ref={canvas} width={width} height={height} onClick={selectAt} aria-label="Mapa continental de las provincias de Costa Rica" />
      <div>
        <div className="province-map-buttons" aria-label="Provincias">
          {provinces.map(({ slug, name }) => <button key={slug} type="button" className="secondary"
            data-visited={visited.has(slug)} aria-pressed={selected === slug} onClick={() => setSelected(slug)}>
            {name} <small>{visited.has(slug) ? '· Visitada' : '· Por visitar'}</small>
          </button>)}
        </div>
        {selected && <div role="status" className="province-map-visits">
          <strong>{provinces.find(({ slug }) => slug === selected)?.name}</strong>
          {selectedVisits.length === 0 ? <p>Aún no has registrado visitas.</p> : <ul>{selectedVisits.map((visit) =>
            <li key={visit.id ?? [visit.place_slug, visit.canton_code, visit.visited_on].join('/')}>{formatVisit(visit)} · {formatter.format(new Date(visit.visited_on))}</li>
          )}</ul>}
        </div>}
      </div>
    </div>
    <small>Límites geográficos de <a href="https://www.geoboundaries.org/" target="_blank" rel="noopener noreferrer">geoBoundaries</a>
      {' · '}<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a></small>
  </section>
}
