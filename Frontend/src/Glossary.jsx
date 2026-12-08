import { useMemo, useState } from 'react'
import { BookOpen, Search, Utensils } from 'lucide-react'
import Action from './Action'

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

export default function Glossary({ terms = [], provinces = [] }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  const categories = useMemo(() => {
    const unique = Array.from(new Set(terms.map((t) => t.category).filter(Boolean)))
    return unique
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

  return (
    <section className="tn-page" aria-label="Glosario de viaje y expresiones costarricenses">
      <header className="tn-masthead">
        <div className="tn-masthead-copy">
          <div className="tn-kicker-row">
            <span className="tn-kicker"><BookOpen size={13} /> Diccionario de Campo</span>
            <span className="tn-folio-tag">{terms.length} términos documentados</span>
          </div>
          <h2>Glosario de viaje y cultura tica</h2>
          <p>
            Modismos cotidianos, platos tradicionales y términos de transporte para orientarte con confianza en sodas, mercados y senderos de Costa Rica.
          </p>
        </div>
        <div className="tn-masthead-actions">
          <Action kind="external" href="https://www.visitcostarica.com/es">
            Guía país oficial ICT
          </Action>
        </div>
      </header>

      <section className="tn-card">
        <div className="tn-field-grid">
          <label className="tn-field">
            Buscar término, plato o significado
            <div style={{ position: 'relative' }}>
              <input
                placeholder="Ej. pura vida, casado, presa, soda…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </label>
        </div>

        <div className="tn-pill-strip" style={{ marginTop: 14 }} role="group" aria-label="Categorías del glosario">
          <button
            type="button"
            className={`tn-pill ${category === '' ? 'active' : ''}`}
            onClick={() => setCategory('')}
          >
            Todas ({terms.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`tn-pill ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {CATEGORY_LABELS[cat] || cat}
            </button>
          ))}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="tn-empty">
          <Search size={22} style={{ opacity: 0.6 }} />
          <p style={{ margin: '8px 0 0' }}>Ningún término coincide con &ldquo;{search}&rdquo;.</p>
        </div>
      ) : (
        <div className="glo-grid">
          {filtered.map((item) => {
            const word = item.expression || item.term || item.slug || 'Expresión tica'
            const [note, rawExample] = String(item.usage_notes || '').split(' Ejemplo: ')
            const example = rawExample ? rawExample.trim().replace(/^[«"“]+|[»"”.]+$/g, '') : ''
            const isFood = foodCategories.has(item.category)
            const prov = item.province_slug ? provinceName[item.province_slug] : null
            return (
              <article key={item.id || item.slug || word} className="glo-card">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                    <span className={`tn-badge ${isFood ? 'tn-badge-warn' : 'tn-badge-ok'}`}>
                      {isFood && <Utensils size={11} />}
                      {CATEGORY_LABELS[item.category] || item.category || item.language || 'Cultura'}
                    </span>
                    {prov && <span className="tn-badge tn-badge-earth">{prov}</span>}
                  </div>
                  <h3 className="glo-word">{word}</h3>
                  {item.meaning && (
                    <p style={{ margin: '6px 0 0', fontSize: '0.92rem', color: 'var(--rutea-night)' }}>{item.meaning}</p>
                  )}
                  {note && (
                    <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--rutea-ink-muted)', lineHeight: 1.48 }}>{note}</p>
                  )}
                </div>
                {example && <p className="glo-example">&laquo;{example}&raquo;</p>}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
