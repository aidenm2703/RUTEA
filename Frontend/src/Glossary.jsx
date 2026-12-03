import { useState } from 'react'
import { BookOpen, Search } from 'lucide-react'
import Action from './Action'
import { photos } from './media'

const food = new Set([
  'soda', 'gallo-pinto', 'casado', 'chorreador', 'pipa', 'olla-de-carne', 'agua-dulce', 'chorreada',
  'chifrijo', 'pejibaye', 'tapa-de-dulce', 'tamal-tico', 'rice-and-beans', 'rondon', 'vigoron', 'churchill',
  'granizado', 'miel-de-chiverre', 'patacones', 'cocada', 'tamal-asado', 'empanada-de-chiverre', 'cajeta',
  'sopa-negra', 'picadillo', 'chorreada-de-maiz', 'cafe-chorreado', 'boca',
])
const categories = [['all', 'Todos'], ['speech', 'Habla cotidiana'], ['food', 'En la mesa'], ['region', 'Tradiciones, naturaleza y regiones']]
const normalize = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export default function Glossary({ terms, provinces }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const provinceNames = new Map(provinces.map(({ slug, name }) => [slug, name]))
  const classify = (term) => term.province_slug || /^(tradición|turismo|gastronomía caribeña|gastronomía de puntarenas|gastronomía limonense)/i.test(term.language)
    ? 'region' : food.has(term.slug) || term.language.startsWith('gastronomía') ? 'food' : 'speech'
  const query = normalize(search.trim())
  const matches = terms.filter((term) => (category === 'all' || category === classify(term))
    && normalize([term.expression, term.usage_notes, term.language, provinceNames.get(term.province_slug)].join(' ')).includes(query))

  return <section aria-labelledby="glossary-title" className="rutea-glossary">
    <header className="glossary-cover">
      <div>
        <p className="eyebrow"><BookOpen size={17} aria-hidden="true" /> Cultura costarricense</p>
        <h1 id="glossary-title">Así hablamos en Costa Rica</h1>
        <p>Encuentra expresiones para conversar, pedir en una soda y reconocer tradiciones de cada región.</p>
      </div>
      <figure>
        <img src={photos.national.src} alt={photos.national.title} />
        <figcaption><a href={photos.national.source} target="_blank" rel="noopener noreferrer">{photos.national.author}</a>
          {' · '}<a href={photos.national.license} target="_blank" rel="noopener noreferrer">Licencia</a></figcaption>
      </figure>
    </header>
    <div className="panel glossary-controls">
      <label className="search-field"><Search size={20} aria-hidden="true" />
        <input aria-label="Buscar en el glosario" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Busca «mejenga», «casado» o «Limón»" />
      </label>
      <div className="glossary-categories" aria-label="Tema">
        {categories.map(([id, label]) => <button type="button" className="secondary" key={id}
          aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>)}
      </div>
    </div>
    <p className="glossary-count" role="status">{matches.length} {matches.length === 1 ? 'entrada' : 'entradas'}</p>
    {matches.length ? <div className="card-grid place-results-grid">
      {matches.map((term) => {
        const [definition, example] = term.usage_notes.split(' Ejemplo: ')
        return <article className="panel glossary-entry" key={term.slug}>
          <p className="eyebrow">{provinceNames.get(term.province_slug) || categories.find(([id]) => id === classify(term))?.[1]}</p>
          <h2>{term.expression}</h2>
          <p>{definition}</p>
          {example && <p className="glossary-example">{example}</p>}
          <Action kind="external" href={term.source_url}>Consultar fuente</Action>
        </article>
      })}
    </div> : <div className="panel"><p>No encontramos entradas para esta búsqueda.</p>
      <button type="button" className="secondary" onClick={() => { setSearch(''); setCategory('all') }}>Limpiar búsqueda</button></div>}
  </section>
}
