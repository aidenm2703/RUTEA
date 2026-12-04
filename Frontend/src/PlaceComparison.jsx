import { GitCompareArrows, X } from 'lucide-react'
import { categories } from './utils/catalog-filters'

const unknown = 'Desconocido'

export default function PlaceComparison({ places, onRemove }) {
  if (!places.length) return null
  return (
    <section className="tn-card tn-card-warm exp-sub-shell" aria-labelledby="compare-title">
      <div className="tn-section-head">
        <div>
          <span className="tn-kicker" style={{ marginBottom: 6 }}>
            <GitCompareArrows size={13} /> Mesa de Comparación
          </span>
          <h2 id="compare-title" style={{ margin: 0, fontFamily: 'var(--font-display)', color: 'var(--rutea-night)' }}>
            Comparar destinos seleccionados ({places.length})
          </h2>
        </div>
        {places.length === 1 && (
          <span className="tn-badge tn-badge-lagoon">
            Elige otro destino para comparar con {places[0].name}
          </span>
        )}
      </div>

      <div className="exp-cmp-grid">
        {places.map((place) => (
          <article key={place.slug} className="exp-cmp-card">
            <div>
              <h3>{place.name}</h3>
              <dl className="exp-cmp-dl" style={{ marginTop: 10 }}>
                <dt>Ubicación</dt>
                <dd>{place.address || place.province}</dd>
                <dt>Tipo</dt>
                <dd>{place.subtype || categories[place.category] || unknown}</dd>
                <dt>Horario</dt>
                <dd>{place.hours || unknown}</dd>
                <dt>Entrada</dt>
                <dd>{place.services?.includes('free') ? 'Gratuita' : place.services?.includes('paid') ? 'De pago' : unknown}</dd>
                <dt>Menú</dt>
                <dd>
                  {place.menu_url
                    ? <a href={place.menu_url} target="_blank" rel="noopener noreferrer">Consultar menú ↗</a>
                    : unknown}
                </dd>
              </dl>
            </div>
            <div>
              <button
                type="button"
                className="tn-btn tn-btn-secondary"
                style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                onClick={() => onRemove(place.slug)}
              >
                <X size={14} /> Quitar de comparación
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
