import { useEffect, useMemo, useState } from 'react'
import { Bird, Compass, Database, ExternalLink, Leaf, Search, Sparkles, Volume2 } from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'

import ProactiveNudge from './ProactiveNudge'
import AgentCard from './AgentCard'
import Pagination from './Pagination'

const BIO_PAGE_SIZE = 6
const TAXA = [
  { id: '', label: 'Todos los grupos', tone: 'all' },
  { id: 'Aves', label: 'Aves', tone: 'aves' },
  { id: 'Mammalia', label: 'Mamíferos', tone: 'mammal' },
  { id: 'Reptilia', label: 'Reptiles', tone: 'reptile' },
  { id: 'Amphibia', label: 'Anfibios', tone: 'amphibian' },
  { id: 'Plantae', label: 'Plantas y flora', tone: 'plant' },
  { id: 'Insecta', label: 'Insectos y mariposas', tone: 'insect' },
  { id: 'Fungi', label: 'Hongos', tone: 'fungi' },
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
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState({ key: '', data: null, error: '' })
  const [speciesDetails, setSpeciesDetails] = useState({})
  const [inatPage, setInatPage] = useState(1)
  const [ebirdPage, setEbirdPage] = useState(1)
  const [gbifPage, setGbifPage] = useState(1)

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
  }, [token, selectedPark, taxon, submittedQuery, requestKey, retry])

  const busy = Boolean(token) && state.key !== requestKey
  const data = state.data

  useEffect(() => {
    if (!token || !data) return undefined
    const names = [...new Set([
      ...(data.inaturalist || []).map((item) => item.scientificName),
      ...(data.ebird?.birds || []).map((item) => item.scientificName),
      ...(data.gbif?.records || []).map((item) => item.scientificName),
    ].filter((name) => typeof name === 'string' && name.trim().split(/\s+/).length >= 2))].slice(0, 8)
    const missing = names.filter((name) => !speciesDetails[name])
    if (!missing.length) return undefined
    let cancelled = false
    Promise.all(missing.map(async (name) => {
      const taxonParams = new URLSearchParams({ taxon: name })
      const soundParams = new URLSearchParams({ species: name, country: 'Costa Rica' })
      const [conservation, birdSounds] = await Promise.all([
        api(`explore/conservation-status?${taxonParams}`, { token }).catch(() => ({ status: 'error' })),
        api(`explore/bird-sounds?${soundParams}`, { token }).catch(() => ({ status: 'error', recordings: [] })),
      ])
      return [name, { conservation, birdSounds }]
    })).then((results) => {
      if (!cancelled) setSpeciesDetails((current) => ({ ...current, ...Object.fromEntries(results) }))
    })
    return () => { cancelled = true }
  }, [data, token, speciesDetails])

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
    <section className="tn-page bio-page" aria-label="Explorador de biodiversidad de Costa Rica">
      <ProactiveNudge surface="biodiversidad" token={token} />
      <AgentCard agentId="biodiversidad" token={token} compact />
      <header className="bio-hero">
        <img className="bio-hero-bg" src={photos.sloth.src} alt="" aria-hidden="true" />
        <div className="bio-hero-scrim" aria-hidden="true" />
        <div className="bio-hero-inner">
          <div className="bio-hero-top">
            <span className="bio-hero-kicker">
              <Leaf size={13} aria-hidden="true" /> Ciencia Ciudadana · Costa Rica
            </span>
            <div className="bio-hero-sources">
              {(data?.attributions ?? [
                { name: 'iNaturalist', url: 'https://www.inaturalist.org/' },
                { name: 'eBird', url: 'https://ebird.org/' },
                { name: 'GBIF', url: 'https://www.gbif.org/' },
              ]).map((attr) => (
                <a
                  key={attr.name}
                  href={attr.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bio-source-pill"
                >
                  {attr.name} <ExternalLink size={11} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <div className="bio-hero-grid">
            <div className="bio-hero-copy">
              <p className="bio-hero-script">6 % de la biodiversidad mundial</p>
              <h2>Explorador de biodiversidad</h2>
              <p>
                Registros verificados de flora y fauna alrededor de parques nacionales y reservas biológicas, respetando la vida silvestre sin intervenir su hábitat.
              </p>

              <div className="bio-hero-metrics" aria-label="Resumen de avistamientos">
                <span className="bio-metric bio-metric--emerald">
                  <Compass size={14} aria-hidden="true" />
                  <strong>{data?.inaturalist?.length ?? 0}</strong> obs. iNaturalist
                </span>
                <span className="bio-metric bio-metric--sky">
                  <Bird size={14} aria-hidden="true" />
                  <strong>{data?.ebird?.birds?.length ?? 0}</strong> aves eBird
                </span>
                <span className="bio-metric bio-metric--amber">
                  <Database size={14} aria-hidden="true" />
                  <strong>{data?.gbif?.totalInArea ?? 0}</strong> registros GBIF
                </span>
              </div>
            </div>

            <div className="bio-hero-polaroids" aria-hidden="true">
              <figure className="bio-polaroid bio-polaroid--back">
                <img src={photos.ginger.src} alt="" loading="lazy" />
                <figcaption>Flora tropical</figcaption>
              </figure>
              <figure className="bio-polaroid bio-polaroid--front">
                <img src={photos.forest.src} alt="" loading="lazy" />
                <figcaption>Bosque vivo</figcaption>
              </figure>
            </div>
          </div>
        </div>
      </header>

      <section className="tn-card bio-filter-card">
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
            className="bio-search-form"
          >
            <label className="tn-field" style={{ flex: 1 }}>
              Especie o nombre común / científico
              <input
                placeholder="Ej. quetzal, Morpho, Heliconia…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button type="submit" className="tn-btn tn-btn-primary bio-search-btn">
              <Search size={15} /> Buscar
            </button>
          </form>
        </div>

        <div className="bio-taxon-strip" role="group" aria-label="Filtrar por grupo taxonómico">
          {TAXA.map((t) => (
            <button
              key={t.id || 'all'}
              type="button"
              className={`bio-taxon-pill bio-tone--${t.tone} ${taxon === t.id ? 'active' : ''}`}
              onClick={() => setTaxon(t.id)}
            >
              <span className="bio-taxon-dot" aria-hidden="true" />
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {state.error && <div className="tn-status-toast is-error">{state.error}</div>}
      {busy && <div className="tn-status-toast">Consultando bases de biodiversidad científica…</div>}

      {data && (
        <>
        {Object.values(data.sources ?? {}).some((source) => source.status === 'error') && (
          <div className="tn-status-toast is-error" role="status">
            Una o más fuentes científicas no respondieron. Los ceros no significan que no haya biodiversidad: revisa la conexión del servidor y vuelve a intentar.
            <button type="button" className="tn-btn tn-btn-secondary" onClick={() => setRetry((value) => value + 1)}>Volver a consultar</button>
          </div>
        )}
        <div className="bio-columns">
          {/* iNaturalist */}
          <section className="tn-card bio-source-card bio-source-card--inat" aria-label="Registros iNaturalist">
            <div className="tn-section-head bio-source-head">
              <h3><Compass size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />iNaturalist</h3>
              <span className="tn-badge tn-badge-ok">{data.inaturalist?.length ?? 0} obs.</span>
            </div>
            {data.inaturalist?.length ? (() => {
              const safeInat = Math.min(inatPage, Math.max(1, Math.ceil(data.inaturalist.length / BIO_PAGE_SIZE)))
              const pageInat = data.inaturalist.slice((safeInat - 1) * BIO_PAGE_SIZE, safeInat * BIO_PAGE_SIZE)
              return (
                <>
                  <div className="bio-obs-list">
                    {pageInat.map((obs) => (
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
                  <Pagination
                    currentPage={safeInat}
                    totalItems={data.inaturalist.length}
                    pageSize={BIO_PAGE_SIZE}
                    onPageChange={setInatPage}
                    ariaLabel="Paginación de observaciones iNaturalist"
                    compact
                  />
                </>
              )
            })() : (
              <div className="tn-empty">{data.sources?.inaturalist?.status === 'error' ? 'iNaturalist no respondió; intenta de nuevo cuando el servidor tenga conexión.' : 'Sin observaciones para este filtro.'}</div>
            )}
          </section>

          {/* eBird */}
          <section className="tn-card bio-source-card bio-source-card--ebird" aria-label="Avistamientos eBird">
            <div className="tn-section-head bio-source-head">
              <h3><Bird size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />eBird (Cornell)</h3>
              <span className={`tn-badge ${data.ebird?.configured ? 'tn-badge-lagoon' : 'tn-badge-earth'}`}>
                {data.ebird?.configured ? `${data.ebird.birds?.length ?? 0} aves` : 'Requiere clave'}
              </span>
            </div>
            {!data.ebird?.configured ? (
              <div className="tn-empty">
                eBird requiere clave API (`EBIRD_API_KEY`). Los registros de aves siguen visibles vía iNaturalist y GBIF.
              </div>
            ) : data.ebird.birds?.length ? (() => {
              const safeEbird = Math.min(ebirdPage, Math.max(1, Math.ceil(data.ebird.birds.length / BIO_PAGE_SIZE)))
              const pageBirds = data.ebird.birds.slice((safeEbird - 1) * BIO_PAGE_SIZE, safeEbird * BIO_PAGE_SIZE)
              return (
                <>
                  <div className="bio-obs-list">
                    {pageBirds.map((bird, idx) => (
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
                  <Pagination
                    currentPage={safeEbird}
                    totalItems={data.ebird.birds.length}
                    pageSize={BIO_PAGE_SIZE}
                    onPageChange={setEbirdPage}
                    ariaLabel="Paginación de avistamientos eBird"
                    compact
                  />
                </>
              )
            })() : (
              <div className="tn-empty">{data.sources?.ebird?.status === 'error' ? 'eBird no respondió; revisa la conexión del servidor.' : 'Sin reportes recientes de aves en esta área.'}</div>
            )}
          </section>

          {/* GBIF */}
          <section className="tn-card bio-source-card bio-source-card--gbif" aria-label="Registros GBIF">
            <div className="tn-section-head bio-source-head">
              <h3><Database size={16} style={{ verticalAlign: '-2px', marginRight: 6 }} />GBIF</h3>
              <span className="tn-badge tn-badge-warn">{data.gbif?.totalInArea ?? 0} en área</span>
            </div>
            {data.gbif?.records?.length ? (() => {
              const safeGbif = Math.min(gbifPage, Math.max(1, Math.ceil(data.gbif.records.length / BIO_PAGE_SIZE)))
              const pageRecords = data.gbif.records.slice((safeGbif - 1) * BIO_PAGE_SIZE, safeGbif * BIO_PAGE_SIZE)
              return (
                <>
                  <div className="bio-obs-list">
                    {pageRecords.map((rec) => (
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
                  <Pagination
                    currentPage={safeGbif}
                    totalItems={data.gbif.records.length}
                    pageSize={BIO_PAGE_SIZE}
                    onPageChange={setGbifPage}
                    ariaLabel="Paginación de registros GBIF"
                    compact
                  />
                </>
              )
            })() : (
              <div className="tn-empty">{data.sources?.gbif?.status === 'error' ? 'GBIF no respondió; revisa la conexión del servidor.' : 'Sin ocurrencias registradas para esta búsqueda.'}</div>
            )}
          </section>
        </div>
        <section className="tn-card bio-conservation-card" aria-label="Estado de conservación y sonidos de aves">
          <div className="tn-section-head">
            <h3><Volume2 size={17} style={{ verticalAlign: '-3px', marginRight: 7 }} />Conservación y cantos de aves</h3>
            <span className="bio-conservation-tag"><Sparkles size={12} aria-hidden="true" /> IUCN Red List · Xeno-canto</span>
          </div>
          <p className="bio-conservation-lead">Las evaluaciones de conservación y grabaciones de canto se consultan automáticamente para las especies observadas arriba.</p>
          <div className="bio-columns">
            {Object.entries(speciesDetails).map(([name, detail]) => (
              <article className="bio-species-detail-card" key={name}>
                <h4><em>{name}</em></h4>
                {detail.conservation.status === 'not_configured'
                  ? <p>Estado IUCN no configurado en el servidor.</p>
                  : <p>Estado de conservación: <strong>{detail.conservation.assessments?.[0]?.category?.code || detail.conservation.assessments?.[0]?.category || (detail.conservation.status === 'empty' ? 'Sin evaluación disponible' : 'No disponible')}</strong> · <a href="https://www.iucnredlist.org/" target="_blank" rel="noreferrer">IUCN</a></p>}
                {detail.birdSounds.status === 'not_configured' ? <p>Cantos no configurados en el servidor.</p>
                  : detail.birdSounds.recordings?.length ? detail.birdSounds.recordings.map((recording) => (
                    <div key={recording.id} className="bio-audio-item">
                      <audio controls preload="none" aria-label={`Grabación de ${name} por ${recording.author}`} src={recording.audioUrl}>Tu navegador no admite audio.</audio>
                      <p>{recording.author} · Licencia {recording.license || 'ver fuente'} · <a href={recording.sourceUrl} target="_blank" rel="noreferrer">Xeno-canto</a></p>
                    </div>
                  )) : <p>No hay grabaciones disponibles para esta especie.</p>}
              </article>
            ))}
          </div>
        </section>
        </>
      )}
    </section>
  )
}
