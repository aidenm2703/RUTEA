import { useEffect, useState } from 'react'
import { Binoculars, Trees } from 'lucide-react'
import { api } from './services/api'
import Action from './Action'

const taxa = [
  ['', 'Toda la biodiversidad'],
  ['Aves', 'Aves'],
  ['Plantae', 'Flora y plantas'],
  ['Mammalia', 'Mamíferos'],
  ['Reptilia', 'Reptiles'],
  ['Amphibia', 'Anfibios'],
  ['Insecta', 'Insectos'],
]

export default function Biodiversity({ token, places }) {
  const parks = places.filter((p) => p.category === 'nature' && p.latitude != null && p.longitude != null).slice(0, 20)
  const [selectedPark, setSelectedPark] = useState('')
  const [taxon, setTaxon] = useState('')
  const [query, setQuery] = useState('')
  const [state, setState] = useState({ key: '', data: null, error: '' })
  const [speciesDetails, setSpeciesDetails] = useState({})

  const activePark = parks.find((p) => p.slug === selectedPark)
  const parkLat = activePark?.latitude ?? ''
  const parkLon = activePark?.longitude ?? ''
  const requestKey = `${token}:${parkLat}:${parkLon}:${taxon}:${query.trim()}`

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const params = new URLSearchParams()
    if (parkLat !== '' && parkLon !== '') {
      params.set('lat', parkLat)
      params.set('lon', parkLon)
    }
    if (taxon) params.set('taxon', taxon)
    if (query.trim()) params.set('q', query.trim())
    api(`explore/biodiversity?${params}`, { token, signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted) setState({ key: requestKey, data: res, error: '' }) })
      .catch((err) => { if (!controller.signal.aborted) setState({ key: requestKey, data: null, error: err.message }) })
    return () => controller.abort()
  }, [token, parkLat, parkLon, taxon, query, requestKey])

  const busy = Boolean(token) && state.key !== requestKey
  const { data, error } = state

  useEffect(() => {
    if (!token || !data) return
    const names = [...new Set([...(data.inaturalist || []).map((item) => item.scientificName), ...(data.ebird?.birds || []).map((item) => item.scientificName), ...(data.gbif?.records || []).map((item) => item.scientificName)].filter((name) => typeof name === 'string' && name.trim().split(/\s+/).length >= 2))].slice(0, 8)
    const missing = names.filter((name) => !speciesDetails[name])
    if (!missing.length) return
    let cancelled = false
    Promise.all(missing.map(async (name) => {
      const params = new URLSearchParams({ taxon: name })
      const sounds = new URLSearchParams({ species: name, country: 'Costa Rica' })
      const [conservation, birdSounds] = await Promise.all([
        api(`explore/conservation-status?${params}`, { token }).catch(() => ({ status: 'error' })),
        api(`explore/bird-sounds?${sounds}`, { token }).catch(() => ({ status: 'error', recordings: [] })),
      ])
      return [name, { conservation, birdSounds }]
    })).then((results) => { if (!cancelled) setSpeciesDetails((current) => ({ ...current, ...Object.fromEntries(results) })) })
    return () => { cancelled = true }
  }, [data, token, speciesDetails])

  return (
    <section aria-labelledby="bio-title">
      <header className="page-heading">
        <p className="eyebrow"><Trees size={16} aria-hidden="true" /> Naturaleza verificable</p>
        <h1 id="bio-title">Explorador de biodiversidad</h1>
        <p>Consulta registros reales de aves, flora y fauna de Costa Rica en iNaturalist, GBIF y eBird.</p>
      </header>

      <div className="panel filter-bar">
        <label className="province-field">Parque o reserva
          <select value={selectedPark} onChange={(e) => setSelectedPark(e.target.value)}>
            <option value="">Todo Costa Rica</option>
            {parks.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label>
        <label className="province-field">Grupo biológico
          <select value={taxon} onChange={(e) => setTaxon(e.target.value)}>
            {taxa.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label className="province-field">Especie o nombre
          <input placeholder="Ej. quetzal, guaria, lapa" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>

      {busy && <p role="status">Consultando observatorios biológicos…</p>}
      {error && <p role="alert">{error}</p>}

      {data && (
        <>
          {Object.values(data.sources ?? {}).some((source) => source.status === 'error') && (
            <p className="panel" role="status">
              Una o más fuentes científicas no respondieron. Los ceros no significan que no haya biodiversidad: revisa la conexión del servidor y vuelve a intentar.
            </p>
          )}
          <section className="panel" aria-label="Observaciones fotográficas iNaturalist">
            <h2><Binoculars size={20} aria-hidden="true" /> Avistamientos con fotografía (iNaturalist)</h2>
            {data.inaturalist.length === 0 ? <p>{data.sources?.inaturalist?.status === 'error' ? 'iNaturalist no respondió; intenta de nuevo cuando el servidor tenga conexión.' : 'No se encontraron observaciones recientes para este filtro.'}</p> : (
              <div className="card-grid place-results-grid">
                {data.inaturalist.map((obs) => (
                  <article className="place-card panel" key={obs.id}>
                    {obs.photoUrl && (
                      <figure className="place-photo">
                        <img src={obs.photoUrl} alt={obs.commonName} loading="lazy" />
                        <figcaption>{obs.attribution} · {obs.licenseCode || 'CC'}</figcaption>
                      </figure>
                    )}
                    <p className="eyebrow">{obs.iconicTaxon}</p>
                    <h3>{obs.commonName}</h3>
                    <p><em>{obs.scientificName}</em></p>
                    <p className="place-access">{obs.placeGuess}{obs.observedOn ? ` · ${obs.observedOn}` : ''}</p>
                    <Action kind="external" href={obs.url}>Ver observación</Action>
                  </article>
                ))}
              </div>
            )}
          </section>

          <div className="passport-forms" style={{ marginTop: '16px' }}>
            <section className="panel">
              <h2>Aves recientes (eBird)</h2>
              {!data.ebird?.configured && <p>Configura EBIRD_API_KEY en el backend para avistamientos en vivo.</p>}
              {data.ebird?.birds?.length ? (
                <ul>
                  {data.ebird.birds.map((b, i) => (
                    <li key={b.speciesCode + i}>
                      <strong>{b.commonName}</strong> (<em>{b.scientificName}</em>) · {b.locationName} ({b.count}) ·{' '}
                      <a href={b.url} target="_blank" rel="noopener noreferrer">Ficha eBird</a>
                    </li>
                  ))}
                </ul>
              ) : <p>{data.sources?.ebird?.status === 'error' ? 'eBird no respondió; revisa la conexión del servidor e intenta de nuevo.' : 'Sin registros de aves para este filtro.'}</p>}
            </section>

            <section className="panel">
              <h2>Registros científicos (GBIF)</h2>
              <p>Total estimado en el área: <strong>{(data.gbif?.totalInArea ?? 0).toLocaleString('es-CR')}</strong> registros.</p>
              {data.gbif?.records?.length ? (
                <ul>
                  {data.gbif.records.slice(0, 8).map((r) => (
                    <li key={r.key}>
                      <strong>{r.vernacularName || r.scientificName}</strong> ({r.family || r.kingdom || 'Registro'}) · {r.locality} ·{' '}
                      <a href={r.url} target="_blank" rel="noopener noreferrer">GBIF</a>
                    </li>
                  ))}
                </ul>
              ) : <p>{data.sources?.gbif?.status === 'error' ? 'GBIF no respondió; revisa la conexión del servidor e intenta de nuevo.' : 'Sin registros devueltos.'}</p>}
            </section>
          </div>
          <section className="panel" aria-label="Estado de conservación y cantos de aves">
            <h2>Conservación y cantos de aves</h2>
            <p>Fuentes: <a href="https://www.iucnredlist.org/" target="_blank" rel="noreferrer">IUCN Red List</a> · <a href="https://xeno-canto.org/" target="_blank" rel="noreferrer">Xeno-canto</a>.</p>
            <div className="card-grid place-results-grid">
              {Object.entries(speciesDetails).map(([name, detail]) => (
                <article className="place-card panel" key={name}>
                  <h3><em>{name}</em></h3>
                  {detail.conservation.status === 'not_configured'
                    ? <p>Estado IUCN no configurado en el servidor.</p>
                    : <p>Estado de conservación: {detail.conservation.assessments?.[0]?.category?.code || detail.conservation.assessments?.[0]?.category || (detail.conservation.status === 'empty' ? 'Sin evaluación disponible' : 'No disponible')} · IUCN Red List</p>}
                  {detail.birdSounds.status === 'not_configured'
                    ? <p>Cantos no configurados en el servidor.</p>
                    : detail.birdSounds.recordings?.length
                      ? detail.birdSounds.recordings.map((recording) => <div key={recording.id}>
                        <audio controls preload="none" aria-label={`Grabación de ${name} por ${recording.author}`} src={recording.audioUrl}>Tu navegador no admite audio.</audio>
                        <p>Grabación: {recording.author} · {recording.type || 'sonido'} · Licencia {recording.license || 'ver fuente'} · <a href={recording.sourceUrl} target="_blank" rel="noreferrer">Xeno-canto</a></p>
                      </div>)
                      : <p>No hay grabaciones para esta especie en Xeno-canto.</p>}
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </section>
  )
}
