import { Utensils } from 'lucide-react'
import Action from './Action'

export default function DishResults({ dish, places }) {
  if (!dish || !places.length) return null
  return (
    <section className="tn-card tn-card-warm exp-sub-shell" aria-labelledby="dish-results-title">
      <div className="exp-dish-shell">
        {dish.photo && (
          <figure className="exp-dish-figure">
            <img src={dish.photo.src} loading="lazy" alt={dish.label} />
            <figcaption>
              Referencia del platillo ·{' '}
              <a href={dish.photo.source} target="_blank" rel="noopener noreferrer">{dish.photo.author}</a>{' · '}
              <a href={dish.photo.license} target="_blank" rel="noopener noreferrer">Licencia</a>
            </figcaption>
          </figure>
        )}
        <div>
          <span className="tn-kicker" style={{ marginBottom: 6 }}>
            <Utensils size={13} /> Sabores en el Menú
          </span>
          <h2 id="dish-results-title" style={{ margin: 0, fontFamily: 'var(--font-display)', color: 'var(--rutea-night)' }}>
            Dónde encontrar {dish.label.toLowerCase()}
          </h2>
          <ul className="exp-dish-list">
            {places.map((place) => (
              <li key={place.slug}>
                <strong>{place.name}</strong>
                <Action kind="external" href={place.menu_url}>Consultar fuente</Action>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
