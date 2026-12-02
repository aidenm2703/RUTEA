import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { accessibilityLabels, categories, cuisineLabel, menuLabels, serviceLabels } from './utils/catalog-filters'
import { api } from './services/api'
import WeatherCard from './WeatherCard'
import ExchangeRate from './ExchangeRate'
import Action from './Action'
import PlaceReviews from './PlaceReviews'
import PlacePhotos from './PlacePhotos'
import { catalogPhoto } from './media'

function MiniMap({ latitude, longitude, name }) {
  const [open, setOpen] = useState(false)
  const bounds = [longitude - .008, latitude - .004, longitude + .008, latitude + .004]
  const query = new URLSearchParams({ bbox: bounds.join(','), layer: 'mapnik', marker: [latitude, longitude].join(',') })
  return <>
    <Action aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      {open ? 'Ocultar mapa' : 'Ver mini mapa'}
    </Action>
    {open && <iframe className="place-map" title={`Mapa de ${name}`} loading="lazy"
      src={`https://www.openstreetmap.org/export/embed.html?${query}`} />}
  </>
}

export default function PlaceCard({ place, token, canton, onVisit, onAgent, onCompare, compared }) {
  const [showWeather, setShowWeather] = useState(false)
  const [showReference, setShowReference] = useState(false)
  const [correctionStatus, setCorrectionStatus] = useState('')
  const photo = catalogPhoto(place.slug)
  const hasCoordinates = place.latitude != null && place.longitude != null
    && Number.isFinite(Number(place.latitude)) && Number.isFinite(Number(place.longitude))
  const destination = hasCoordinates ? `${place.latitude},${place.longitude}`
    : [...new Set([place.name, place.address, canton, place.province, 'Costa Rica'].filter(Boolean))].join(', ')
  const imported = place.evidence_kind === 'openstreetmap'
  const featureLabels = place.accessibility_features?.map((key) => accessibilityLabels[key]).filter(Boolean) ?? []
  const services = place.services?.map((key) => serviceLabels[key]).filter(Boolean) ?? []
  return <article className="place-card panel">
    {photo ? <figure className="place-photo catalog-photo">
      <img src={photo.src} alt={photo.title} loading="lazy" />
      <figcaption><a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.author}</a>
        {' · '}<a href={photo.license} target="_blank" rel="noopener noreferrer">Licencia</a></figcaption>
    </figure> : <PlacePhotos key={place.slug} id={place.google_place_id} name={place.name} token={token} />}
    <p className="eyebrow"><MapPin size={14} aria-hidden="true" />
      {[place.province, canton, place.subtype || categories[place.category]].filter(Boolean).join(' · ')}
    </p>
    <h3>{place.name}</h3>
    {place.address && <p className="place-address">{place.address}</p>}
    {place.visit_notes !== place.subtype && <p>{place.visit_notes}</p>}
    {place.vegan_menu && <p className="menu-label">{menuLabels[place.vegan_menu]}</p>}
    {place.vegetarian_options && !place.vegan_menu && <p className="menu-label">Opciones vegetarianas</p>}
    {place.meat_options && (place.vegan_menu === 'vegan_options' || place.vegetarian_options) &&
      <p className="menu-label">Menú mixto · con carne y opciones sin carne</p>}
    {Boolean(place.cuisine_codes?.length) && <p><strong>Cocina</strong> {place.cuisine_codes.map(cuisineLabel).join(', ')}</p>}
    {Boolean(services.length) && <p><strong>Servicios</strong> {services.join(' · ')}</p>}
    <p className="place-access"><strong>Accesibilidad</strong> {featureLabels.join(', ') || 'Sin información disponible'}</p>
    {place.menu_url && <details className="menu-preview">
      <summary>Ver menú</summary>
      {Boolean(place.menu_preview?.length) && <ul>{place.menu_preview.map(({ dish, type }) =>
        <li key={dish}>{dish} <small>· {type}</small></li>)}</ul>}
      <Action kind="website" href={place.menu_url}>Abrir menú oficial</Action>
    </details>}
    <details>
      <summary>Información y fuentes</summary>
      {place.hours && <p><strong>Horario registrado</strong> {place.hours}</p>}
      {place.reviewed_on && <p className="place-access">
        {imported ? 'Datos comunitarios de OpenStreetMap · Extracto del ' : 'Revisión del catálogo · '}
        <time dateTime={String(place.reviewed_on).slice(0, 10)}>{String(place.reviewed_on).slice(0, 10)}</time>
      </p>}
      {hasCoordinates && <p className="place-access">Punto cartográfico aproximado. Consulta el acceso exacto con el lugar.</p>}
      <ul>{place.links.map((link) => <li key={link.kind + link.url}>
        <Action kind="external" href={link.url}>{link.label}</Action>
      </li>)}</ul>
    </details>
    <details onToggle={(event) => setShowReference(event.currentTarget.open)}>
      <summary>Tipo de cambio de referencia</summary>
      {showReference && <ExchangeRate token={token} />}
    </details>
    <details onToggle={(event) => setShowWeather(event.currentTarget.open)}>
      <summary>Pronóstico del cantón</summary>
      {showWeather && <WeatherCard canton={place.canton_code} token={token} />}
    </details>
    <PlaceReviews place={place} token={token} />
    <details>
      <summary>Reportar corrección o dato de accesibilidad</summary>
      <form onSubmit={async (event) => {
        event.preventDefault()
        const form = event.currentTarget
        const fd = new FormData(form)
        setCorrectionStatus('Enviando…')
        try {
          await api('community/corrections', {
            token,
            method: 'POST',
            body: {
              placeSlug: place.slug,
              fieldArea: fd.get('fieldArea'),
              details: fd.get('details'),
              sourceUrl: fd.get('sourceUrl') || null,
            },
          })
          setCorrectionStatus('Reporte enviado para revisión humana.')
          form.reset()
        } catch (err) {
          setCorrectionStatus(err.message)
        }
      }}>
        <label>Área
          <select name="fieldArea">
            <option value="accessibility">Accesibilidad (rampas, baños, parqueo)</option>
            <option value="hours">Horario</option>
            <option value="prices">Entradas o precios</option>
            <option value="menu">Menú / alimentación</option>
            <option value="rural_community">Turismo rural comunitario</option>
            <option value="other">Otro</option>
          </select>
        </label>
        <label>Detalle verificable <textarea name="details" required minLength={5} maxLength={1000} rows={2} /></label>
        <label>Enlace oficial opcional (https://) <input name="sourceUrl" type="url" placeholder="https://..." /></label>
        <button className="secondary" type="submit">Enviar corrección</button>
        {correctionStatus && <p role="status">{correctionStatus}</p>}
      </form>
    </details>
    <details>
      <summary>Preparar mi visita con RUTEA</summary>
      <div className="place-actions">
        <Action onClick={() => onAgent('preguntale', `¿Qué puedo conocer en ${place.name} y qué debería verificar antes de ir?`)}>Conocer el lugar</Action>
        <Action onClick={() => onAgent('accesibilidad', `¿Qué condiciones de acceso están documentadas para ${place.name}?`)}>Consultar accesibilidad</Action>
        <Action onClick={() => onAgent('maleta', `¿Qué debería llevar para visitar ${place.name}?`)}>Preparar equipaje</Action>
        <Action onClick={() => onAgent('presupuesto', `Ayúdame a preparar un presupuesto para visitar ${place.name}. Pídeme los precios que hagan falta.`)}>Armar presupuesto</Action>
      </div>
    </details>
    <div className="place-actions">
      <Action kind="directions" destination={destination} placeId={place.google_place_id}>Cómo llegar</Action>
      <Action onClick={onVisit}>Registrar visita</Action>
      <button type="button" className="secondary" aria-pressed={compared} onClick={onCompare}>
        {compared ? 'Quitar de comparación' : 'Comparar lugar'}
      </button>
      {hasCoordinates && <MiniMap latitude={Number(place.latitude)} longitude={Number(place.longitude)} name={place.name} />}
    </div>
  </article>
}
