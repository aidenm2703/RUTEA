import { Accessibility, BookOpen, MapPin, ShieldCheck, Utensils } from 'lucide-react'
import { accessibilityLabels, categories, cuisineLabel, menuLabels } from './utils/catalog-filters'
import Action from './Action'
import PlacePhotos from './PlacePhotos'
import { catalogPhoto } from './media'

export default function PlaceCard({ place, token, canton, onVisit, onCompare, compared, onOpenDetail }) {
  const photo = catalogPhoto(place.slug)
  const hasCoordinates = place.latitude != null && place.longitude != null
    && Number.isFinite(Number(place.latitude)) && Number.isFinite(Number(place.longitude))
  const destination = hasCoordinates
    ? `${place.latitude},${place.longitude}`
    : [...new Set([place.name, place.address, canton, place.province, 'Costa Rica'].filter(Boolean))].join(', ')
  const imported = place.evidence_kind === 'openstreetmap'
  const featureLabels = place.accessibility_features?.map((key) => accessibilityLabels[key]).filter(Boolean) ?? []
  const isFree = place.services?.includes('free')
  const isRural = place.services?.includes('rural_community')

  return (
    <article className="p04-specimen-card">
      <div className={`p04-card-media ${!photo && !place.google_place_id ? 'p04-card-media--placeholder' : ''}`}>
        <span className={`p04-source-stamp ${imported ? 'p04-source-stamp--osm' : ''}`}>
          <ShieldCheck size={12} aria-hidden="true" />
          {imported ? 'OpenStreetMap' : 'Catálogo RUTEA'}
        </span>
        {photo ? (
          <figure className="place-photo catalog-photo">
            <img src={photo.src} alt={photo.title} loading="lazy" />
            <figcaption>
              <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.author}</a>
              {' · '}
              <a href={photo.license} target="_blank" rel="noopener noreferrer">Licencia</a>
            </figcaption>
          </figure>
        ) : place.google_place_id ? (
          <PlacePhotos key={place.slug} id={place.google_place_id} name={place.name} token={token} />
        ) : (
          <span className="p04-placeholder-label">{place.province || 'Costa Rica'} · Ficha documental</span>
        )}
      </div>

      <div className="p04-card-body">
        <p className="p04-card-eyebrow">
          <MapPin size={13} aria-hidden="true" />
          {[place.province, canton, place.subtype || categories[place.category]].filter(Boolean).join(' · ')}
        </p>

        <h3 className="p04-card-title">{place.name}</h3>
        {place.address && <p className="p04-card-address">{place.address}</p>}
        {place.visit_notes && place.visit_notes !== place.subtype && (
          <p className="p04-card-notes">{place.visit_notes}</p>
        )}

        <div className="p04-chip-row">
          {isFree && <span className="p04-pill p04-pill--free">Entrada gratuita</span>}
          {featureLabels.length > 0 ? (
            <span className="p04-pill p04-pill--access" title={featureLabels.join(', ')}>
              <Accessibility size={12} aria-hidden="true" /> Ley 7600 ({featureLabels.length})
            </span>
          ) : (
            <span className="p04-pill p04-pill--unknown">Accesibilidad: sin dato</span>
          )}
          {place.vegan_menu && (
            <span className="p04-pill p04-pill--diet">
              <Utensils size={11} aria-hidden="true" /> {menuLabels[place.vegan_menu]}
            </span>
          )}
          {!place.vegan_menu && place.vegetarian_options && (
            <span className="p04-pill p04-pill--diet">Opciones vegetarianas</span>
          )}
          {isRural && <span className="p04-pill">Rural comunitario</span>}
          {Boolean(place.cuisine_codes?.length) && (
            <span className="p04-pill">{place.cuisine_codes.slice(0, 2).map(cuisineLabel).join(', ')}</span>
          )}
        </div>

        <div className="p04-card-footer">
          <button type="button" className="p04-open-btn" onClick={() => onOpenDetail?.(place)}>
            <BookOpen size={15} aria-hidden="true" /> Ver ficha completa
          </button>
          <div className="p04-quick-actions">
            <Action kind="directions" destination={destination} placeId={place.google_place_id}>Cómo llegar</Action>
            <Action onClick={onVisit}>Registrar visita</Action>
            <button type="button" className="secondary" aria-pressed={compared} onClick={onCompare}>
              {compared ? 'En comparación' : 'Comparar'}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
