import Action from './Action'

export default function DishResults({ dish, places }) {
  if (!dish || !places.length) return null
  return <section className="panel dish-results" aria-labelledby="dish-results-title">
    {dish.photo && <figure className="place-photo dish-photo">
      <img src={dish.photo.src} loading="lazy" alt={dish.label} />
      <figcaption>Foto de referencia del platillo · <a href={dish.photo.source} target="_blank" rel="noopener noreferrer">{dish.photo.author}</a>
        {' · '}<a href={dish.photo.license} target="_blank" rel="noopener noreferrer">Licencia</a></figcaption>
    </figure>}
    <div>
      <h2 id="dish-results-title">Dónde encontrar {dish.label.toLowerCase()}</h2>
      <ul>{places.map((place) => <li key={place.slug}>
        <strong>{place.name}</strong> <Action kind="external" href={place.menu_url}>Consultar fuente</Action>
      </li>)}</ul>
    </div>
  </section>
}
