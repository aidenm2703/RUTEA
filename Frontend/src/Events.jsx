import Action from './Action'

const events = [
  { id: 'cascanueces-2026', province: 'san-jose', canton: 101, name: 'Ballet El Cascanueces',
    start: '2026-12-04', end: '2026-12-13', location: 'Teatro Popular Melico Salazar',
    description: 'Funciones de ballet del 4 al 13 de diciembre. Consulta las fechas y horas de cada función.',
    source: 'https://agenda.mcj.go.cr/evento/ballet-el-cascanueces-teatro-popular-melico-salazar-0' },
  { id: 'festival-luz-2026', province: 'san-jose', canton: 101, name: 'Festival de la Luz',
    start: '2026-12-12', end: '2026-12-12', location: 'Paseo Colón, San José',
    description: 'Desfile con bandas y espectáculos desde las 6 p. m.',
    source: 'https://www.msj.go.cr/docu/Comunicados/CP-Lanzamiento%20Festival%20de%20la%20Luz%20.pdf' },
]
const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const fmt = new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const dateText = (value) => fmt.format(new Date(value + 'T00:00:00Z'))

export default function Events({ province, canton, search }) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date())
  const query = normalize(search.trim())
  const upcoming = events.filter((item) => item.end >= today
    && (!province || item.province === province)
    && (!canton || Number(canton) === item.canton)
    && normalize(item.name + ' ' + item.location + ' ' + item.description).includes(query))
  return <section aria-labelledby="events-title">
    <h2 id="events-title">Eventos próximos</h2>
    <p>Consulta fechas y condiciones de asistencia con el organizador.</p>
    {upcoming.length ? <div className="card-grid place-results-grid">{upcoming.map((item) => (
      <article className="panel event-card" key={item.id}>
        <p className="eyebrow"><time dateTime={item.start}>{dateText(item.start)}</time>
          {item.end !== item.start && <> al <time dateTime={item.end}>{dateText(item.end)}</time></>}</p>
        <h3>{item.name}</h3><p>{item.location}</p><p>{item.description}</p>
        <Action kind="external" href={item.source}>Consultar al organizador</Action>
      </article>
    ))}</div> : <p className="panel" role="status">Aún no hay eventos confirmados para esta búsqueda.</p>}
    <p className="event-more"><Action kind="external" href="https://agenda.mcj.go.cr/listado-eventos">Ver agenda oficial de Costa Rica</Action></p>
  </section>
}
