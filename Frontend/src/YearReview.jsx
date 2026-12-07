import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, Camera, Search, Share2, Users } from 'lucide-react'
import { api } from './services/api'
import RuteaLoader from './RuteaLoader'
import './YearReview.css'

const currentYear = new Date().getFullYear()
const visibilityLabels = { private: 'Privada', friends: 'Solo amigos', public: 'Pública' }

export default function YearReview({ token }) {
  const [year, setYear] = useState(currentYear)
  const [review, setReview] = useState(null)
  const [friends, setFriends] = useState({ friends: [], incoming: [], outgoing: [] })
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [friendId, setFriendId] = useState('')
  const [preview, setPreview] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const path = friendId
      ? `me/friends/${encodeURIComponent(friendId)}/year-in-review?year=${year}`
      : `me/year-in-review?year=${year}${preview ? '&preview=true' : ''}`
    Promise.all([
      api(path, { token, signal: controller.signal }),
      api('me/friends', { token, signal: controller.signal }),
    ]).then(([data, people]) => {
      if (controller.signal.aborted) return
      setReview(data); setFriends(people); setError('')
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [token, year, preview, friendId, reload])

  async function searchTravelers(event) {
    event.preventDefault()
    try { setResults((await api(`me/friends?q=${encodeURIComponent(search)}`, { token })).results) }
    catch (failure) { setError(failure.message) }
  }

  async function mutate(path, method, body) {
    setError(''); setStatus('')
    try {
      await api(path, { token, method, body })
      setStatus('Cambios guardados.')
      setReload((value) => value + 1)
    } catch (failure) { setError(failure.message) }
  }

  const readOnly = Boolean(friendId)
  return <section className="year-review" aria-labelledby="year-review-title">
    <header className="page-heading">
      <p className="eyebrow"><CalendarDays size={16} aria-hidden="true" /> Tu año viajero</p>
      <h1 id="year-review-title">Resumen del año en Costa Rica</h1>
      <p>Recorridos, cantones, provincias, sellos y recuerdos que guardaste en RUTEA.</p>
    </header>
    {!review && !error && (
      <RuteaLoader
        title="Preparando tu resumen del año…"
        subtitle="Calculando kilómetros, provincias y postales de Costa Rica"
      />
    )}
    {error && <p className="field-note" role="alert">{error}</p>}
    {status && <p className="field-note" role="status">{status}</p>}
    <div className="panel year-review-toolbar">
      {readOnly && <button className="secondary" onClick={() => setFriendId('')}><ArrowLeft size={15} /> Mi resumen</button>}
      <label>Año <input type="number" min="2000" max={currentYear + 1} value={year} onChange={(event) => setYear(Number(event.target.value))} /></label>
      {!readOnly && !review?.available && <button className="secondary" onClick={() => setPreview((value) => !value)}>
        {preview ? 'Cerrar vista previa' : 'Vista previa del Resumen Anual'}
      </button>}
      {review?.message && <span role="status">{review.message}</span>}
      {review?.preview && <strong>Vista previa</strong>}
    </div>
    {review && <>
      <div className="year-review-stats">
        {[
          ['Destinos', review.stats.places], ['Visitas', review.stats.visits], ['Provincias', review.stats.provinces],
          ['Cantones', review.stats.cantons], ['Kilómetros estimados', `${review.stats.estimatedKm} km`],
        ].map(([label, value]) => <article className="panel" key={label}><span>{label}</span><strong>{value}</strong></article>)}
      </div>
      <div className="passport-forms">
        <section className="panel">
          <h2>Lugares y fechas</h2>
          {review.visits.length ? <ol>{review.visits.map((visit) => <li key={visit.id}>
            <strong>{visit.place_name}</strong> · {visit.visited_on} · {visit.province_slug || 'Costa Rica'}
          </li>)}</ol> : <p>No hay visitas registradas en {year}.</p>}
          <h3>Sellos del año</h3>
          {review.stamps.length ? <ul>{review.stamps.map((stamp) => <li key={stamp.id}>{stamp.title} · {stamp.date}</li>)}</ul> : <p>No hay sellos fechados para este año todavía.</p>}
        </section>
        <section className="panel">
          <h2><Camera size={18} /> Fotos de tus visitas</h2>
          {review.photos.length ? <div className="year-review-photos">{review.photos.map((photo) => <figure key={photo.id}>
            <img src={photo.image_url} alt={photo.caption} loading="lazy" />
            <figcaption>{photo.place_name} · {photo.visited_on}<br />{photo.caption}</figcaption>
            {!readOnly && <label>Privacidad <select value={photo.visibility} onChange={(event) => mutate(`me/community-photos/${photo.id}/visibility`, 'PATCH', { visibility: event.target.value })}>
              {Object.entries(visibilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>}
          </figure>)}</div> : <p>No hay fotos de visitas en {year}. Puedes agregarlas desde Comunidad.</p>}
        </section>
      </div>
      {!readOnly && <section className="panel year-review-share">
        <h2><Share2 size={18} /> Compartir con amistades</h2>
        <p>El resumen se comparte solo con amistades aceptadas. Las fotos privadas se mantienen ocultas.</p>
        <select aria-label="Privacidad del resumen" value={review.shareVisibility} onChange={(event) => mutate('me/year-in-review/share', 'POST', { year, visibility: event.target.value })}>
          <option value="private">Solo yo</option><option value="friends">Amistades</option>
        </select>
      </section>}
      {!readOnly && <section className="panel year-review-friends">
        <h2><Users size={18} /> Amistades de RUTEA</h2>
        <form className="place-actions" onSubmit={searchTravelers}>
          <label>Buscar viajeros <input value={search} onChange={(event) => setSearch(event.target.value)} minLength="2" /></label>
          <button className="secondary"><Search size={15} /> Buscar</button>
        </form>
        {results.map((person) => <p key={person.id}>{person.display_name} <button className="secondary" onClick={() => mutate(`me/friends/${person.id}`, 'POST', {})}>Enviar solicitud</button></p>)}
        {friends.incoming.map((person) => <p key={person.other_id}>Solicitud de {person.other_name} <button className="secondary" onClick={() => mutate(`me/friends/${person.other_id}/accept`, 'POST', {})}>Aceptar</button></p>)}
        {friends.friends.map((person) => <p key={person.other_id}>{person.other_name} <button className="secondary" onClick={() => { setFriendId(person.other_id); setPreview(false) }}>Ver resumen de {year}</button></p>)}
      </section>}
    </>}
  </section>
}
