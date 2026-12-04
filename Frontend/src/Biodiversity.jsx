import { useEffect, useMemo, useState } from 'react'
import { Bird, Compass, Database, ExternalLink, Leaf, Search } from 'lucide-react'
import { api } from './services/api'

const TAXA = [
  { id: '', label: 'Todos los grupos' },
  { id: 'Aves', label: 'Aves' },
  { id: 'Mammalia', label: 'Mamíferos' },
  { id: 'Reptilia', label: 'Reptiles' },
  { id: 'Amphibia', label: 'Anfibios' },
  { id: 'Plantae', label: 'Plantas y flora' },
  { id: 'Insecta', label: 'Insectos y mariposas' },
  { id: 'Fungi', label: 'Hongos' },
]

export default function Biodiversity({ token, places = [] }) {
  const parks = useMemo(
    () => places.filter((p) => p.latitude != null && p.longitude != null && ['national_park', 'nature_reserve'].includes(p.category)),
    [places],
  )
  const [selectedSlug, setSelectedSlug] = useState('')
  const [taxon, setTaxon] = useState('')
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [state, setState] = useState({ key: '', data: null, error: '' })

  const selectedPark = useMemo(() => parks.find((p) => p.slug === selectedSlug) ?? null, [parks, selectedSlug])

  const requestKey = useMemo(() => {
    const lat = selectedPark?.latitude ?? ''
    const lon = selectedPark?.longitude ?? ''
    return `${lat}|${lon}|${taxon}|${submittedQuery}`
  }, [selectedPark, taxon, submittedQuery])

  useEffect(() => {
    if (!token) return
    const params = new URLSearchParams()
    if (selectedPark) {
      params.set('lat', String(selectedPark.latitude))
      params.set('lon', String(selectedPark.longitude))
    }
    if (taxon) params.set('taxon', taxon)
    if (submittedQuery) params.set('q', submittedQuery)

    const controller = new AbortController()
    api(`explore/biodiversity?${params}`, { token, signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setState({ key: requestKey, data: res, error: '' })
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, data: null, error: err.message || 'Error al consultar biodiversidad.' })
        }
      })
    return () => controller.abort()
  }, [token, selectedPark, taxon, submittedQuery, requestKey])

  const busy = Boolean(token) && state.key !== requestKey
  const data = state.data

  if (!token) {
    return (
      <section className="tn-page">
        <header className="tn-masthead">
          <div className="tn-masthead-copy">
            <div className="tn-kicker-row">
              <span className="tn-kicker"><Leaf size={13} /> Bitácora Naturalista</span>
            </div>
            <h2>Explorador de biodiversidad</h2>
            <p>Inicia sesión para consultar avistamientos de ciencia ciudadana en tiempo real con iNaturalist, eBird y GBIF.</p>
          </div>
        </header>
      </section>
    )
  }

  return (
    <section className="tn-page" aria-label="Explorador de biodiversidad de Costa Rica">
      <header className="tn-masthead">
        <div className="tn-masthead-copy">
          <div className="tn-kicker-row">
            <span className="tn-kicker"><Leaf size={13} /> Ciencia Ciudadana · CR</span>
            <span className="tn-folio-tag">iNaturalist · eBird · GBIF</span>
          </div>
          <h2>Explorador de biodiversidad</h2>
          <p>
            Registros verificados de flora y fauna alrededor de parques nacionales y reservas biológicas, respetando la vida silvestre sin intervenir su hábitat.
          </p>
        </div>
        {data?.attributions && (
          <div className="tn-masthead-actions">
            {data.attributions.map((attr) => (
              <a
                key={attr.name}
                href={attr.url}
                target="_blank"
                rel="noopener noreferrer"
                className="tn-btn tn-btn-secondary"
                style={{ padding: '6px 12px', fontSize: '0.78rem' }}
              >
                {attr.name} <ExternalLink size={12} />
              </a>
            ))}
          </div>
        )}
      </header>

      <section className="tn-card">
        <div className="tn-field-grid">
          <label className="tn-field">
            Área protegida / zona
            <select value={selectedSlug} onChange={(e) => setSelectedSlug(e.target.value)}>
              <option value="">Todo Costa Rica (panorama nacional)</option>
              {parks.map((p) => (
                <option key={p.slug} value={p.slug}>{p.name} ({p.province})</option>
              ))}
            </select>
          </label>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              setSubmittedQuery(query.trim())
            }}
            style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}
          >
            <label className="tn-field" style={{ flex: 1 }}>
              Especie o nombre común / científico
              <input
                placeholder="Ej. quetzal, Morpho, Heliconia…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button type="submit" className="tn-btn tn-btn-primary">
              <Search size={15} /> Buscar
            </button>
          </form>
        </div>

        <div className="tn-pill-strip" style={{ marginTop: 14 }} role="group" aria-label="Filtrar por grupo taxonómico">
          {TAXA.map((t) => (
            <button
              key={t.id || 'all'}
              type="button"
              className={`tn-pill ${taxon === t.id ? 'active' : ''}`}
              onClick={() => setTaxon(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {state.error && <div className="tn-status-toast is-error">{state.error}</div>}
      {busy && <div className="tn-status-toast">Consultando bases de biodiversidad científica…</div>}

      {data && (
        <div className="bio-columns">
          {/* iNaturalist */}
          <section className="tn-card bio-source-card" aria-label="Registros iNaturalist">
            <div className="tn-section-head">
              <h3><Compass size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />iNaturalist</h3>
              <span className="tn-badge tn-badge-ok">{data.inaturalist?.length ?? 0} obs.</span>
            </div>
            {data.inaturalist?.length ? (
              <div className="bio-obs-list">
                {data.inaturalist.map((obs) => (
                  <article key={obs.id} className="bio-obs-item">
                    {obs.photoUrl && <img className="bio-obs-img" src={obs.photoUrl} alt={obs.commonName} loading="lazy" />}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong style={{ display: 'block', color: 'var(--rutea-night)', fontSize: '0.92rem' }}>{obs.commonName}</strong>
                      <em style={{ display: 'block', fontSize: '0.78rem', color: 'var(--rutea-ink-muted)' }}>{obs.scientificName}</em>
                      <small style={{ display: 'block', fontSize: '0.75rem', color: 'rgba(23,63,74,0.68)' }}>
                        {obs.placeGuess} {obs.observedOn ? `· ${obs.observedOn}` : ''}
                      </small>
                      <a href={obs.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--rutea-forest)' }}>
                        Ver observación ↗
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="tn-empty">Sin observaciones para este filtro.</div>
            )}
          </section>

          {/* eBird */}
          <section className="tn-card bio-source-card" aria-label="Avistamientos eBird">
            <div className="tn-section-head">
              <h3><Bird size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />eBird (Cornell)</h3>
              <span className={`tn-badge ${data.ebird?.configured ? 'tn-badge-ok' : 'tn-badge-earth'}`}>
                {data.ebird?.configured ? `${data.ebird.birds?.length ?? 0} aves` : 'Requiere clave'}
              </span>
            </div>
            {!data.ebird?.configured ? (
              <div className="tn-empty">
                eBird requiere clave API (`EBIRD_API_KEY`). Los registros de aves siguen visibles vía iNaturalist y GBIF.
              </div>
            ) : data.ebird.birds?.length ? (
              <div className="bio-obs-list">
                {data.ebird.birds.map((bird, idx) => (
                  <article key={`${bird.speciesCode}-${idx}`} className="bio-obs-item">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong style={{ display: 'block', color: 'var(--rutea-night)', fontSize: '0.92rem' }}>{bird.commonName}</strong>
                      <em style={{ display: 'block', fontSize: '0.78rem', color: 'var(--rutea-ink-muted)' }}>{bird.scientificName}</em>
                      <small style={{ display: 'block', fontSize: '0.75rem' }}>
                        {bird.count} ind. · {bird.locationName}
                      </small>
                      <a href={bird.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--rutea-lagoon)' }}>
                        Ficha eBird ↗
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="tn-empty">Sin reportes recientes de aves en esta área.</div>
            )}
          </section>

          {/* GBIF */}
          <section className="tn-card bio-source-card" aria-label="Registros GBIF">
            <div className="tn-section-head">
              <h3><Database size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />GBIF</h3>
              <span className="tn-badge tn-badge-lagoon">{data.gbif?.totalInArea ?? 0} en área</span>
            </div>
            {data.gbif?.records?.length ? (
              <div className="bio-obs-list">
                {data.gbif.records.map((rec) => (
                  <article key={rec.key} className="bio-obs-item">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong style={{ display: 'block', color: 'var(--rutea-night)', fontSize: '0.9rem' }}>
                        {rec.vernacularName || rec.scientificName}
                      </strong>
                      <em style={{ display: 'block', fontSize: '0.78rem', color: 'var(--rutea-ink-muted)' }}>
                        {rec.scientificName} {rec.family ? `(${rec.family})` : ''}
                      </em>
                      <small style={{ display: 'block', fontSize: '0.75rem' }}>
                        {rec.locality} {rec.eventDate ? `· ${rec.eventDate}` : ''}
                      </small>
                      <a href={rec.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--rutea-forest)' }}>
                        Registro GBIF ↗
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="tn-empty">Sin ocurrencias registradas para esta búsqueda.</div>
            )}
          </section>
        </div>
      )}
    </section>
  )
}
