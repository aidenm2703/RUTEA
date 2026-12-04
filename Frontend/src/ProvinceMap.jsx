import { useEffect, useRef, useState } from 'react'
import boundaries from './data/costa-rica-provinces.json'

const width = 720
const height = 405
const polygons = (geometry) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)
const slug = (name) => name.replace('Provincia ', '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(' ', '-')
const point = ([lon, lat]) => [24 + (lon + 86.25) * 172, 28 + (11.34 - lat) * 115]
const formatter = new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeZone: 'UTC' })

const PROVINCE_THEMES = {
  'san-jose': {
    color: '#C85A32',
    tint: '#F0C2B1',
    ink: '#FFF9F0',
    motif: 'Terracota cafetalera · Valle Central y cordillera',
  },
  alajuela: {
    color: '#2D6A4F',
    tint: '#B7D8C7',
    ink: '#FFF9F0',
    motif: 'Verde volcánico · Volcán Arenal y llanuras del norte',
  },
  cartago: {
    color: '#7CB342',
    tint: '#D4E9BA',
    ink: '#173F4A',
    motif: 'Verde de montaña · Brumas del Irazú y Valle de Orosi',
  },
  heredia: {
    color: '#8E4A85',
    tint: '#E3C3DF',
    ink: '#FFF9F0',
    motif: 'Guaria morada · Volcán Barva y cafetales',
  },
  guanacaste: {
    color: '#E09F3E',
    tint: '#F7DFB3',
    ink: '#173F4A',
    motif: 'Oro de pampa · Sabana, sol y bosque seco tropical',
  },
  puntarenas: {
    color: '#235D8A',
    tint: '#B5D2E8',
    ink: '#FFF9F0',
    motif: 'Azul Pacífico · Golfo, islas y Península de Osa',
  },
  limon: {
    color: '#009688',
    tint: '#B2E5DF',
    ink: '#FFF9F0',
    motif: 'Turquesa Caribe · Arrecifes, manglares y canales',
  },
}

const DEFAULT_THEME = {
  color: '#397657',
  tint: '#D5DFCA',
  ink: '#FFF9F0',
  motif: 'Territorio costarricense',
}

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
    const visitedSet = new Set(progress.split(',').filter(Boolean))
    ctx.clearRect(0, 0, width, height)

    let selectedShape = null
    paths.current = boundaries.features.map(({ geometry, properties }) => {
      const id = slug(properties.name)
      const theme = PROVINCE_THEMES[id] || DEFAULT_THEME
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
      const isVisited = visitedSet.has(id)
      const isSelected = id === selected
      ctx.fillStyle = isVisited ? theme.color : isSelected ? theme.tint : '#DFE5D4'
      ctx.strokeStyle = '#FFFDF7'
      ctx.lineWidth = 2
      ctx.fill(path, 'evenodd')
      ctx.stroke(path)
      if (isSelected) selectedShape = path
      return { id, path }
    })

    if (selectedShape) {
      ctx.save()
      ctx.strokeStyle = '#173F4A'
      ctx.lineWidth = 3.2
      ctx.stroke(selectedShape)
      ctx.restore()
    }
  }, [progress, selected])

  function selectAt(event) {
    const element = event.currentTarget
    const box = element.getBoundingClientRect()
    const x = ((event.clientX - box.left) * width) / box.width
    const y = ((event.clientY - box.top) * height) / box.height
    const context = element.getContext('2d')
    const match = paths.current.find(({ path }) => context.isPointInPath(path, x, y, 'evenodd'))
    if (match) setSelected(match.id)
  }

  const selectedTheme = PROVINCE_THEMES[selected] || DEFAULT_THEME

  return (
    <section className="panel province-map" aria-label="Mapa de tu recorrido">
      <h2>Tu mapa de Costa Rica</h2>
      <p>
        {visited.size} de {provinces.length || 7} provincias recorridas. Cada provincia luce su color representativo al marcarla.
      </p>
      <div className="province-map-layout">
        <canvas
          ref={canvas}
          width={width}
          height={height}
          onClick={selectAt}
          aria-label="Mapa continental de las provincias de Costa Rica"
        />
        <div>
          <div className="province-map-buttons" aria-label="Provincias">
            {provinces.map(({ slug: provSlug, name }) => {
              const theme = PROVINCE_THEMES[provSlug] || DEFAULT_THEME
              const isVisited = visited.has(provSlug)
              const isSelected = selected === provSlug
              return (
                <button
                  key={provSlug}
                  type="button"
                  className="secondary province-pill-btn"
                  data-visited={isVisited}
                  aria-pressed={isSelected}
                  onClick={() => setSelected(provSlug)}
                  style={{
                    '--prov-color': theme.color,
                    '--prov-tint': theme.tint,
                    '--prov-ink': theme.ink,
                  }}
                >
                  <span className="province-color-dot" aria-hidden="true" />
                  <span>{name}</span>
                  <small>{isVisited ? '· Visitada' : '· Por visitar'}</small>
                </button>
              )
            })}
          </div>
          {selected && (
            <div
              role="status"
              className="province-map-visits"
              style={{ borderLeft: `4px solid ${selectedTheme.color}` }}
            >
              <strong>{provinces.find(({ slug: provSlug }) => provSlug === selected)?.name}</strong>
              <p style={{ margin: '2px 0 8px', fontSize: '0.82rem', color: 'rgba(23,63,74,0.78)' }}>
                {selectedTheme.motif}
              </p>
              {selectedVisits.length === 0 ? (
                <p style={{ margin: 0 }}>Aún no has registrado visitas.</p>
              ) : (
                <ul>
                  {selectedVisits.map((visit) => (
                    <li key={visit.id ?? [visit.place_slug, visit.canton_code, visit.visited_on].join('/')}>
                      {formatVisit(visit)} · {formatter.format(new Date(visit.visited_on))}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
      <small>
        Límites geográficos de{' '}
        <a href="https://www.geoboundaries.org/" target="_blank" rel="noopener noreferrer">
          geoBoundaries
        </a>{' '}
        ·{' '}
        <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">
          ODbL 1.0
        </a>
      </small>
    </section>
  )
}
