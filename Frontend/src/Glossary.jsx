import { useMemo, useRef, useState } from 'react'
import { BookOpen, Compass, ExternalLink, MapPin, MessageCircle, Search, Sparkles, Utensils, X } from 'lucide-react'
import { photos } from './media'

import ProactiveNudge from './ProactiveNudge'
import AgentCard from './AgentCard'
import Pagination from './Pagination'
import { useGridPageSize } from './utils/useGridPageSize'

const MAX_GLOSSARY_PER_PAGE = 10
const foodCategories = new Set(['gastronomy', 'gastronomia', 'food', 'drinks'])

const CATEGORY_LABELS = {
  gastronomy: 'Gastronomía',
  gastronomia: 'Gastronomía',
  food: 'Comida típica',
  drinks: 'Bebidas',
  slang: 'Expresiones ticas',
  culture: 'Cultura y costumbres',
  transport: 'Transporte y rutas',
  nature: 'Naturaleza y clima',
}

const FALLBACK_TONES = ['slang', 'food', 'nature', 'culture', 'transport']

function getToneForCategory(cat, index = 0) {
  const key = String(cat || '').toLowerCase()
  if (foodCategories.has(key)) return 'food'
  if (key.includes('slang') || key.includes('expres') || key.includes('modism')) return 'slang'
  if (key.includes('cultur') || key.includes('costum') || key.includes('trad')) return 'culture'
  if (key.includes('transp') || key.includes('ruta') || key.includes('viaj')) return 'transport'
  if (key.includes('natur') || key.includes('clim') || key.includes('ecos')) return 'nature'
  return FALLBACK_TONES[index % FALLBACK_TONES.length]
}

export default function Glossary({ terms = [], provinces = [], token = null }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const listTopRef = useRef(null)
  const gridRef = useRef(null)
  const glossaryPageSize = useGridPageSize(gridRef, MAX_GLOSSARY_PER_PAGE, 9, `${terms.length}-${category}-${search}`)

  const categories = useMemo(() => {
    const unique = Array.from(new Set(terms.map((t) => t.category).filter(Boolean)))
    return unique
  }, [terms])

  const categoryCounts = useMemo(() => {
    const counts = {}
    terms.forEach((t) => {
      if (t.category) counts[t.category] = (counts[t.category] || 0) + 1
    })
    return counts
  }, [terms])

  const provinceName = useMemo(
    () => Object.fromEntries(provinces.map((p) => [p.slug, p.name])),
    [provinces],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return terms.filter((t) => {
      if (category && t.category !== category) return false
      if (!q) return true
      return [t.expression, t.term, t.meaning, t.usage_notes, t.category, t.language]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    })
  }, [terms, category, search])

  const foodCount = useMemo(
    () => terms.filter((t) => foodCategories.has(t.category)).length,
    [terms],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / glossaryPageSize))
  const safePage = Math.min(page, totalPages)
  const paginatedTerms = filtered.slice((safePage - 1) * glossaryPageSize, safePage * glossaryPageSize)

  return (
    <section className="tn-page glo-page" aria-label="Glosario de viaje y expresiones costarricenses">
      <ProactiveNudge surface="glosario" token={token} />
      <AgentCard agentId="cultura" token={token} compact />
      <header className="glo-hero">
        <img className="glo-hero-bg" src={photos.national.src} alt="" aria-hidden="true" />
        <div className="glo-hero-scrim" aria-hidden="true" />
        <div className="glo-hero-inner">
          <div className="glo-hero-top">
            <span className="glo-hero-kicker">
              <BookOpen size={13} aria-hidden="true" /> Diccionario de Campo · Cultura Tica
            </span>
            <a
              href="https://www.visitcostarica.com/es"
              target="_blank"
              rel="noopener noreferrer"
              className="glo-ict-pill"
            >
              Guía país oficial ICT <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>

          <div className="glo-hero-grid">
            <div className="glo-hero-copy">
              <p className="glo-hero-script">¡Pura vida, mae! · Hablá como local</p>
              <h2>Glosario de viaje y cultura tica</h2>
              <p>
                Modismos cotidianos, platos tradicionales y términos de transporte para orientarte con confianza en sodas, mercados y senderos de Costa Rica.
              </p>

              <div className="glo-hero-metrics" aria-label="Resumen del diccionario">
                <span className="glo-metric glo-metric--coral">
                  <MessageCircle size={14} aria-hidden="true" />
                  <strong>{terms.length}</strong> términos documentados
                </span>
                <span className="glo-metric glo-metric--teal">
                  <Sparkles size={14} aria-hidden="true" />
                  <strong>{categories.length || 1}</strong> categorías culturales
                </span>
                {foodCount > 0 && (
                  <span className="glo-metric glo-metric--gold">
                    <Utensils size={14} aria-hidden="true" />
                    <strong>{foodCount}</strong> platos y sabores
                  </span>
                )}
              </div>
            </div>

            <div className="glo-hero-polaroids" aria-hidden="true">
              <figure className="glo-polaroid glo-polaroid--back">
                <img src={photos.ginger.src} alt="" loading="lazy" />
                <figcaption>Sabores y color</figcaption>
              </figure>
              <figure className="glo-polaroid glo-polaroid--front">
                <img src={photos.sphere.src} alt="" loading="lazy" />
                <figcaption>Herencia tica</figcaption>
              </figure>
            </div>
          </div>
        </div>
      </header>

      <section className="tn-card glo-filter-card">
        <div className="glo-search-row">
          <label className="glo-search-box">
            <Search size={18} aria-hidden="true" />
            <input
              aria-label="Buscar término, plato o significado"
              placeholder="Buscá un modismo, plato o significado (ej. pura vida, casado, presa, soda…)"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            />
            {search && (
              <button
                type="button"
                className="glo-search-clear"
                aria-label="Borrar búsqueda"
                onClick={() => { setSearch(''); setPage(1) }}
              >
                <X size={14} />
              </button>
            )}
          </label>

          <span className="glo-results-pill" role="status">
            <Compass size={14} aria-hidden="true" />
            {filtered.length} de {terms.length} {terms.length === 1 ? 'término' : 'términos'}
          </span>
        </div>

        <div className="glo-cat-strip" role="group" aria-label="Categorías del glosario">
          <button
            type="button"
            className={`glo-cat-pill glo-tone--all ${category === '' ? 'active' : ''}`}
            onClick={() => { setCategory(''); setPage(1) }}
          >
            Todas <span className="glo-cat-count">{terms.length}</span>
          </button>
          {categories.map((cat, idx) => {
            const tone = getToneForCategory(cat, idx)
            return (
              <button
                key={cat}
                type="button"
                className={`glo-cat-pill glo-tone--${tone} ${category === cat ? 'active' : ''}`}
                onClick={() => { setCategory(cat); setPage(1) }}
              >
                <span className="glo-cat-dot" aria-hidden="true" />
                {CATEGORY_LABELS[cat] || cat}
                <span className="glo-cat-count">{categoryCounts[cat] ?? 0}</span>
              </button>
            )
          })}
        </div>
      </section>

      <div ref={listTopRef} />

      {filtered.length === 0 ? (
        <div className="tn-empty glo-empty">
          <Search size={24} style={{ opacity: 0.65 }} />
          <p style={{ margin: '8px 0 0' }}>Ningún término coincide con &ldquo;{search}&rdquo;.</p>
          {(search || category) && (
            <button
              type="button"
              className="tn-btn tn-btn-secondary"
              style={{ marginTop: 12 }}
              onClick={() => { setSearch(''); setCategory(''); setPage(1) }}
            >
              Ver todos los términos
            </button>
          )}
        </div>
      ) : (
        <>
          <div ref={gridRef} className="glo-grid">
            {paginatedTerms.map((item, idx) => {
              const word = item.expression || item.term || item.slug || 'Expresión tica'
              const [note, rawExample] = String(item.usage_notes || '').split(' Ejemplo: ')
              const example = rawExample ? rawExample.trim().replace(/^[«"“]+|[»"”.]+$/g, '') : ''
              const isFood = foodCategories.has(item.category)
              const prov = item.province_slug ? provinceName[item.province_slug] : null
              const tone = getToneForCategory(item.category, idx)
              return (
                <article key={item.id || item.slug || word} className={`glo-card glo-card--${tone}`}>
                  <div>
                    <div className="glo-card-badges">
                      <span className={`glo-badge glo-badge--${tone}`}>
                        {isFood && <Utensils size={11} aria-hidden="true" />}
                        {CATEGORY_LABELS[item.category] || item.category || item.language || 'Cultura'}
                      </span>
                      {prov && (
                        <span className="glo-prov-badge">
                          <MapPin size={11} aria-hidden="true" /> {prov}
                        </span>
                      )}
                    </div>
                    <h3 className="glo-word">{word}</h3>
                    {item.meaning && <p className="glo-meaning">{item.meaning}</p>}
                    {note && <p className="glo-note">{note}</p>}
                  </div>
                  {example && <p className="glo-example">&laquo;{example}&raquo;</p>}
                </article>
              )
            })}
          </div>
          <Pagination
            currentPage={safePage}
            totalItems={filtered.length}
            pageSize={glossaryPageSize}
            onPageChange={setPage}
            itemLabel="términos"
            ariaLabel="Paginación del glosario"
            scrollTargetRef={listTopRef}
          />
        </>
      )}
    </section>
  )
}
