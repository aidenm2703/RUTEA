import { useMemo, useRef, useState } from 'react'
import { MapPin, Search, X } from 'lucide-react'

function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

export default function PlaceSearchInput({
  places = [],
  value = '',
  onChange,
  placeholder = 'Buscá un parque, playa, volcán o restaurante…',
  required = false,
  id,
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const blurTimer = useRef(null)

  const selectedPlace = useMemo(
    () => places.find((p) => p.slug === value) || null,
    [places, value],
  )

  const sortedPlaces = useMemo(
    () => [...places].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es')),
    [places],
  )

  const matches = useMemo(() => {
    const q = normalize(query)
    if (!q) return sortedPlaces
    return sortedPlaces.filter((p) => normalize(`${p.name} ${p.province || ''} ${p.slug}`).includes(q))
  }, [sortedPlaces, query])

  function handleSelect(place) {
    window.clearTimeout(blurTimer.current)
    onChange?.(place.slug)
    setQuery(place.name)
    setOpen(false)
  }

  function handleClear() {
    onChange?.('')
    setQuery('')
    setOpen(true)
  }

  const displayValue = open ? query : (selectedPlace ? selectedPlace.name : query)

  return (
    <div className="place-search-combo">
      <div className={`place-search-field${selectedPlace ? ' has-selection' : ''}`}>
        <Search size={16} className="place-search-icon" aria-hidden="true" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          placeholder={placeholder}
          value={displayValue}
          required={required && !value}
          onFocus={() => {
            window.clearTimeout(blurTimer.current)
            setQuery(selectedPlace ? selectedPlace.name : query)
            setOpen(true)
          }}
          onBlur={() => {
            blurTimer.current = window.setTimeout(() => setOpen(false), 160)
          }}
          onChange={(event) => {
            const next = event.target.value
            setQuery(next)
            setOpen(true)
            if (value && next.trim() === '') onChange?.('')
          }}
        />
        {(value || query) && (
          <button
            type="button"
            className="place-search-clear"
            aria-label="Limpiar destino"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && (
        <ul className="place-search-dropdown" role="listbox">
          <li className="place-search-counter" aria-hidden="true">
            {matches.length} de {places.length} destinos disponibles
          </li>
          {matches.length === 0 ? (
            <li className="place-search-empty">No encontramos ningún lugar con &ldquo;{query}&rdquo;.</li>
          ) : (
            matches.map((place) => (
              <li key={place.slug} role="option" aria-selected={place.slug === value}>
                <button
                  type="button"
                  className={`place-search-option${place.slug === value ? ' is-selected' : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(place)}
                >
                  <MapPin size={14} aria-hidden="true" />
                  <span className="place-search-opt-name">{place.name}</span>
                  {place.province && <small className="place-search-opt-prov">{place.province}</small>}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
