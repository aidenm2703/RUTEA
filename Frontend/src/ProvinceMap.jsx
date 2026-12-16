import { useEffect, useMemo, useRef, useState } from 'react'
import boundaries from './data/costa-rica-provinces.json'
import { triggerDropletBurst } from './utils/burst'

const width = 720
const height = 405
const polygons = (geometry) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates)
const slug = (name) => name.replace('Provincia ', '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(' ', '-')
const point = ([lon, lat]) => [24 + (lon + 86.25) * 172, 28 + (11.34 - lat) * 115]
const formatter = new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeZone: 'UTC' })

const PROVINCE_THEMES = {
  'san-jose': {
    color: '#C85A32',
    selectedFill: '#DF8B6B',
    tint: '#F4DCD1',
    ink: '#FFF9F0',
    shortTag: 'Valle Central · Cafetales',
    motif: 'Terracota cafetalera · Valle Central y cordillera',
  },
  alajuela: {
    color: '#2D6A4F',
    selectedFill: '#58967A',
    tint: '#D4E7DC',
    ink: '#FFF9F0',
    shortTag: 'Volcán Arenal · Llanuras',
    motif: 'Verde volcánico · Volcán Arenal y llanuras del norte',
  },
  cartago: {
    color: '#7CB342',
    selectedFill: '#A3CD73',
    tint: '#E4F0D2',
    ink: '#173F4A',
    shortTag: 'Irazú · Valle de Orosi',
    motif: 'Verde de montaña · Brumas del Irazú y Valle de Orosi',
  },
  heredia: {
    color: '#8E4A85',
    selectedFill: '#B67BB0',
    tint: '#EDE0EC',
    ink: '#FFF9F0',
    shortTag: 'Volcán Barva · Orquídeas',
    motif: 'Guaria morada · Volcán Barva y cafetales',
  },
  guanacaste: {
    color: '#E09F3E',
    selectedFill: '#EBBF72',
    tint: '#F9EBD2',
    ink: '#173F4A',
    shortTag: 'Sabana · Bosque seco',
    motif: 'Oro de pampa · Sabana, sol y bosque seco tropical',
  },
  puntarenas: {
    color: '#235D8A',
    selectedFill: '#588EB8',
    tint: '#D6E6F2',
    ink: '#FFF9F0',
    shortTag: 'Pacífico · Islas y Osa',
    motif: 'Azul Pacífico · Golfo, islas y Península de Osa',
  },
  limon: {
    color: '#009688',
    selectedFill: '#4BB7AC',
    tint: '#D2EFEA',
    ink: '#FFF9F0',
    shortTag: 'Caribe · Arrecifes',
    motif: 'Turquesa Caribe · Arrecifes, manglares y canales',
  },
}

const DEFAULT_THEME = {
  color: '#397657',
  selectedFill: '#6A994E',
  tint: '#E2E9D9',
  ink: '#FFF9F0',
  shortTag: 'Costa Rica',
  motif: 'Territorio costarricense',
}

function drawAtlasBackdrop(ctx) {
  ctx.fillStyle = '#E5F4FA'
  ctx.fillRect(0, 0, width, height)

  // Subtle cartographic graticule lines
  ctx.save()
  ctx.strokeStyle = 'rgba(23, 63, 74, 0.065)'
  ctx.lineWidth = 1
  for (let gx = 90; gx < width; gx += 90) {
    ctx.beginPath()
    ctx.moveTo(gx, 14)
    ctx.lineTo(gx, height - 14)
    ctx.stroke()
  }
  for (let gy = 81; gy < height; gy += 81) {
    ctx.beginPath()
    ctx.moveTo(14, gy)
    ctx.lineTo(width - 14, gy)
    ctx.stroke()
  }

  // Double hairline map frame
  ctx.strokeStyle = 'rgba(23, 63, 74, 0.16)'
  ctx.strokeRect(10, 10, width - 20, height - 20)
  ctx.strokeStyle = 'rgba(176, 137, 104, 0.35)'
  ctx.strokeRect(14, 14, width - 28, height - 28)

  // Subtle ocean & sea typography
  ctx.fillStyle = 'rgba(23, 63, 74, 0.38)'
  ctx.font = '600 10px Inter, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('M A R   C A R I B E', 568, 74)
  ctx.fillText('O C É A N O   P A C Í F I C O', 178, 344)

  // Minimalist compass rose (bottom-left)
  const cx = 62
  const cy = 338
  ctx.strokeStyle = 'rgba(23, 63, 74, 0.34)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.arc(cx, cy, 16, 0, Math.PI * 2)
  ctx.moveTo(cx, cy - 22)
  ctx.lineTo(cx, cy + 20)
  ctx.moveTo(cx - 20, cy)
  ctx.lineTo(cx + 20, cy)
  ctx.stroke()

  // North arrow tip
  ctx.fillStyle = 'rgba(23, 63, 74, 0.56)'
  ctx.beginPath()
  ctx.moveTo(cx, cy - 22)
  ctx.lineTo(cx - 4, cy - 8)
  ctx.lineTo(cx + 4, cy - 8)
  ctx.closePath()
  ctx.fill()

  ctx.font = '700 9px Epilogue, system-ui, sans-serif'
  ctx.fillText('N', cx, cy - 26)
  ctx.restore()
}

const HEAT_PALETTE = ['#E7DFCF', '#9BC7B3', '#4E947B', '#2D6F61', '#173F4A']

function heatColorForCount(count, maxCount) {
  if (!count || count <= 0 || maxCount <= 0) return HEAT_PALETTE[0]
  const ratio = count / maxCount
  if (ratio <= 0.25) return HEAT_PALETTE[1]
  if (ratio <= 0.5) return HEAT_PALETTE[2]
  if (ratio <= 0.75) return HEAT_PALETTE[3]
  return HEAT_PALETTE[4]
}

export default function ProvinceMap({
  provinces = [],
  visits = [],
  formatVisit = (v) => v?.place_name || v?.place_slug || 'Destino',
  compact = false,
  heatMode = false,
  selectedProvince,
  onSelectProvince = null,
}) {
  const [internalSelected, setInternalSelected] = useState(() => visits[0]?.province_slug ?? 'san-jose')
  const selected = selectedProvince !== undefined ? selectedProvince : internalSelected
  const chooseProvince = (provSlug) => {
    setInternalSelected(provSlug)
    onSelectProvince?.(provSlug)
  }
  const [hovered, setHovered] = useState('')
  const canvas = useRef(null)
  const paths = useRef([])
  const visited = new Set(visits.map(({ province_slug }) => province_slug))
  const selectedVisits = visits.filter((visit) => visit.province_slug === selected)
  const countsByProvince = useMemo(() => visits.reduce((acc, v) => {
    if (v?.province_slug) acc[v.province_slug] = (acc[v.province_slug] || 0) + 1
    return acc
  }, {}), [visits])
  const maxHeatCount = Math.max(0, ...Object.values(countsByProvince))

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, width, height)

    drawAtlasBackdrop(ctx)

    // Pre-build geometry paths
    const shapes = boundaries.features.map(({ geometry, properties }) => {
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
      return { id, path }
    })

    // Subtle paper-cut landmass shadow
    ctx.save()
    ctx.shadowColor = 'rgba(23, 63, 74, 0.16)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 4
    ctx.fillStyle = '#DED9C8'
    shapes.forEach(({ path }) => ctx.fill(path, 'evenodd'))
    ctx.restore()

    let selectedShape = null
    paths.current = shapes.map(({ id, path }) => {
      const theme = PROVINCE_THEMES[id] || DEFAULT_THEME
      const isSelected = id === selected
      const isHovered = id === hovered

      if (heatMode) {
        const provCount = countsByProvince[id] || 0
        ctx.fillStyle = provCount > 0
          ? heatColorForCount(provCount, maxHeatCount)
          : isHovered
            ? '#D6CEBC'
            : HEAT_PALETTE[0]
      } else {
        ctx.fillStyle = isSelected
          ? theme.color
          : isHovered
            ? theme.tint
            : '#DFDAC8'
      }

      ctx.strokeStyle = '#FFFDF7'
      ctx.lineWidth = 1.9
      ctx.fill(path, 'evenodd')
      ctx.stroke(path)

      if (isSelected) selectedShape = path
      return { id, path }
    })

    if (selectedShape) {
      ctx.save()
      ctx.strokeStyle = heatMode ? '#C86D4A' : '#173F4A'
      ctx.lineWidth = 2.8
      ctx.stroke(selectedShape)
      ctx.restore()
    }
  }, [selected, hovered, heatMode, countsByProvince, maxHeatCount])

  function findProvinceAt(event) {
    const element = event.currentTarget
    const box = element.getBoundingClientRect()
    const x = ((event.clientX - box.left) * width) / box.width
    const y = ((event.clientY - box.top) * height) / box.height
    const context = element.getContext('2d')
    return paths.current.find(({ path }) => context.isPointInPath(path, x, y, 'evenodd'))
  }

  function selectAt(event) {
    const match = findProvinceAt(event)
    if (match) {
      triggerDropletBurst(event, 'compare', { count: 10, radius: 40 })
      chooseProvince(match.id)
    }
  }

  function hoverAt(event) {
    const match = findProvinceAt(event)
    setHovered((prev) => (prev === (match?.id ?? '') ? prev : (match?.id ?? '')))
  }

  const selectedTheme = PROVINCE_THEMES[selected] || DEFAULT_THEME
  const selectedProvinceName = provinces.find(({ slug: provSlug }) => provSlug === selected)?.name

  if (compact) {
    return (
      <div className="sp-province-map-compact">
        <div className="sp-map-canvas-frame">
          <canvas
            ref={canvas}
            width={width}
            height={height}
            onClick={selectAt}
            onMouseMove={hoverAt}
            onMouseLeave={() => setHovered('')}
            aria-label="Mapa continental de las provincias de Costa Rica"
          />
          <small className="province-attribution">
            geoBoundaries · ODbL 1.0
          </small>
        </div>

        <div className="sp-map-legend" role="group" aria-label="Provincias de Costa Rica">
          {provinces.map(({ slug: provSlug, name }) => {
            const theme = PROVINCE_THEMES[provSlug] || DEFAULT_THEME
            const isVisited = visited.has(provSlug)
            const isSelected = selected === provSlug
            const count = countsByProvince[provSlug] || 0
            const dotColor = heatMode ? heatColorForCount(count, maxHeatCount) : theme.color
            return (
              <button
                key={provSlug}
                type="button"
                className={`sp-map-chip ${isVisited ? 'is-visited' : 'is-pending'} ${isSelected ? 'is-selected' : ''}`}
                aria-pressed={isSelected}
                onClick={(event) => {
                  triggerDropletBurst(event, 'compare', { count: 8, radius: 34 })
                  chooseProvince(provSlug)
                }}
              >
                <span
                  className="sp-map-dot"
                  style={{
                    backgroundColor: isVisited ? dotColor : 'transparent',
                    borderColor: isVisited ? dotColor : '#94A89F',
                  }}
                  aria-hidden="true"
                />
                <span>{name}{isVisited ? (heatMode ? ` · ${count}` : ' ✓') : ''}</span>
              </button>
            )
          })}
        </div>

        {selected && (
          <div className="sp-map-selected-bar" style={{ borderLeftColor: selectedTheme.color }} role="status">
            <strong>{selectedProvinceName}</strong>
            <span>
              {selectedVisits.length > 0
                ? `${selectedVisits.length} ${selectedVisits.length === 1 ? 'visita' : 'visitas'}: ${selectedVisits.slice(0, 2).map(formatVisit).join(', ')}`
                : `${selectedTheme.shortTag} · Aún por explorar`}
            </span>
          </div>
        )}
      </div>
    )
  }

  return (
    <section className="panel province-map" aria-label="Mapa de tu recorrido">
      <div className="province-map-head">
        <div>
          <span className="province-atlas-kicker">Carta Nacional · Costa Rica</span>
          <h2>Tu mapa de Costa Rica</h2>
          <p>
            Cada provincia luce un color propio al visitarla o seleccionarla. Toca cualquier región para ver tus registros.
          </p>
        </div>
        <div className="province-progress-badge" aria-live="polite">
          <strong>{visited.size} / {provinces.length || 7}</strong>
          <span>provincias recorridas</span>
        </div>
      </div>

      <div className="province-map-layout">
        <div className="province-canvas-frame">
          <canvas
            ref={canvas}
            width={width}
            height={height}
            onClick={selectAt}
            onMouseMove={hoverAt}
            onMouseLeave={() => setHovered('')}
            aria-label="Mapa continental de las provincias de Costa Rica"
          />
          <small className="province-attribution">
            Cartografía base de{' '}
            <a href="https://www.geoboundaries.org/" target="_blank" rel="noopener noreferrer">
              geoBoundaries
            </a>{' '}
            ·{' '}
            <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">
              ODbL 1.0
            </a>
          </small>
        </div>

        <div className="province-atlas-side">
          <div className="province-map-buttons" role="group" aria-label="Provincias">
            {provinces.map(({ slug: provSlug, name }) => {
              const theme = PROVINCE_THEMES[provSlug] || DEFAULT_THEME
              const isVisited = visited.has(provSlug)
              const isSelected = selected === provSlug
              const count = visits.filter((v) => v.province_slug === provSlug).length
              return (
                <button
                  key={provSlug}
                  type="button"
                  className="secondary province-index-row"
                  data-visited={isVisited}
                  aria-pressed={isSelected}
                  onClick={(event) => {
                    triggerDropletBurst(event, 'compare', { count: 9, radius: 38 })
                    chooseProvince(provSlug)
                  }}
                  style={{
                    '--prov-color': theme.color,
                    '--prov-tint': theme.tint,
                    '--prov-ink': theme.ink,
                  }}
                >
                  <span className="province-color-swatch" aria-hidden="true" />
                  <span className="province-row-name">
                    <strong>{name}</strong>
                    <small>{theme.shortTag}</small>
                  </span>
                  <span className="province-row-state">
                    {isVisited ? `${count} visita${count === 1 ? '' : 's'}` : 'Por visitar'}
                  </span>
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
              <div className="province-visit-head">
                <strong>{selectedProvinceName}</strong>
                <span className="province-visit-chip" style={{ background: selectedTheme.tint }}>
                  {selectedVisits.length > 0 ? `${selectedVisits.length} registro(s)` : 'Sin visitas'}
                </span>
              </div>
              <p className="province-visit-motif">{selectedTheme.motif}</p>
              {selectedVisits.length === 0 ? (
                <p className="province-visit-empty">
                  Marca un destino de {selectedProvinceName} abajo en «Registrar visita» para sellar esta provincia en tu mapa.
                </p>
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
    </section>
  )
}
