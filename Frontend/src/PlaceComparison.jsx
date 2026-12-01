import { categories } from './utils/catalog-filters'

const unknown = 'Desconocido'

export default function PlaceComparison({ places, onRemove }) {
  if (!places.length) return null
  return <section className="panel compare-places" aria-labelledby="compare-title">
    <h2 id="compare-title">Comparar destinos</h2>
    {places.length === 1 && <p>Selecciona otro lugar para compararlo con {places[0].name}.</p>}
    <div className="card-grid place-results-grid">{places.map((place) => <article key={place.slug}>
      <h3>{place.name}</h3>
      <dl>
        <dt>Ubicación</dt><dd>{place.address || place.province}</dd>
        <dt>Tipo de lugar</dt><dd>{place.subtype || categories[place.category] || unknown}</dd>
        <dt>Horario</dt><dd>{place.hours || unknown}</dd>
        <dt>Entrada</dt><dd>{place.services?.includes('free') ? 'Gratuita' : place.services?.includes('paid') ? 'De pago' : unknown}</dd>
        <dt>Menú</dt><dd>{place.menu_url ? <a href={place.menu_url} target="_blank" rel="noopener noreferrer">Consultar menú</a> : unknown}</dd>
      </dl>
      <button type="button" className="secondary" onClick={() => onRemove(place.slug)}>Quitar {place.name}</button>
    </article>)}</div>
  </section>
}
