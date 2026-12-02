import { useEffect, useRef, useState } from 'react'
import { Accessibility, ArrowUpRight, BedDouble, Camera, Clock3, Compass, Landmark, Map as MapIcon, MapPin, PawPrint, Search, SlidersHorizontal, Sun, Trees, Utensils, Volume2, VolumeX, X } from 'lucide-react'
import { api } from './services/api'
import { ConfirmEmail } from './Account'
import Passport from './Passport'
import Agents from './Agents'
import GooglePlaces from './GooglePlaces'
import Glossary from './Glossary'
import Events from './Events'
import Biodiversity from './Biodiversity'
import Trips from './Trips'
import Community from './Community'
import InteractiveMap from './InteractiveMap'
import Exhibition from './Exhibition'
import PlaceComparison from './PlaceComparison'
import DishResults from './DishResults'
import { findDish, photos } from './media'
import Audit from './Audit'
import AccountRemoval from './AccountRemoval'
import Moderation from './Moderation'
import { RecommendationReason } from './PlaceReviews'
import PlaceCard from './PlaceCard'
import Landing, { Carousel } from './Landing'
import logo from './assets/rutea-logo.svg'
import { accessibilityLabels, categories, cuisineLabel, filterPlaces, googlePriceLabels, serviceLabels } from './utils/catalog-filters'
import './App.css'
import './Landing.css'
import './TravelJournal.css'

const emptyFilters = { province: '', canton: '', category: '', subtype: '', diet: '', cuisine: '', search: '',
  accessibility: [], services: [], hasHours: false, evidence: '', entrance: '', withPhotos: false,
  openNow: false, minRating: '', priceLevel: '', order: '', petFriendly: false, hasMenu: false, plants: false, events: false,
  accessibleOnly: false, ruralOnly: false }
const pageSize = 24
const emptyCatalog = { loading: true, provinces: [], cantons: [], glossary: [] }
const categoryIcons = { '': Compass, nature: Trees, culture: Landmark, restaurant: Utensils, lodging: BedDouble }

export default function App() {
  const [emailAction] = useState(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const purpose = hash.get('accion')
    const code = hash.get('codigo')
    return ['verify', 'reset'].includes(purpose) && /^[A-Za-z0-9_-]{43}$/.test(code ?? '') ? { purpose, code } : null
  })
  const [view, setView] = useState('inicio')
  const [exhibition, setExhibition] = useState(false)
  const [agentLaunch, setAgentLaunch] = useState(null)
  const [comparison, setComparison] = useState([])
  const [token, setToken] = useState(() => sessionStorage.getItem('rutea-session') ?? '')
  const [catalog, setCatalog] = useState(emptyCatalog)
  const [extra, setExtra] = useState({ role: '', places: [] })
  const [retry, setRetry] = useState(0)
  const [filters, setFilters] = useState(emptyFilters)
  const [limit, setLimit] = useState(pageSize)
  const [destination, setDestination] = useState('')
  const [showMap, setShowMap] = useState(false)
  const [weatherDestinations, setWeatherDestinations] = useState(null)
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('rutea-sounds') !== 'off')
  const filterDrawer = useRef(null)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    const options = { token, signal: controller.signal }
    async function loadCatalog() {
      try {
        const [provinces, cantons, glossary] = await Promise.all(
          ['provinces', 'cantons', 'glossary'].map((path) => api(`catalog/${path}`, options)),
        )
        const details = await Promise.all(provinces.map(({ slug }) => api(`catalog/provinces/${slug}`, options)))
        if (!controller.signal.aborted) setCatalog({ loading: false, provinces: details, cantons, glossary })
      } catch (error) {
        if (!controller.signal.aborted) setCatalog({ loading: false, error: error.message, provinces: [], cantons: [], glossary: [] })
      }
    }
    loadCatalog()
    api('me/profile', options).then((profile) => {
      if (!controller.signal.aborted) setExtra((previous) => ({ ...previous, role: profile.role }))
    }).catch(() => {})
    api('reviews/recommendations', options).then(({ places }) => {
      if (!controller.signal.aborted) setExtra((previous) => ({ ...previous, places }))
    }).catch(() => {})
    return () => controller.abort()
  }, [token, retry])

  function updateSession(value) {
    if (value) sessionStorage.setItem('rutea-session', value)
    else sessionStorage.removeItem('rutea-session')
    setToken(value)
    setCatalog(emptyCatalog)
    setExtra({ role: '', places: [] })
    setDestination('')
    setFilters(emptyFilters)
    setExhibition(false)
    setComparison([])
    setLimit(pageSize)
    setView(value ? 'explorar' : 'inicio')
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    function expired() { updateSession('') }
    window.addEventListener('rutea-session-expired', expired)
    return () => window.removeEventListener('rutea-session-expired', expired)
  }, [])

  function navigate(next) {
    if (next !== 'agentes') setAgentLaunch(null)
    setView(next)
    window.scrollTo({ top: 0 })
  }

  const places = catalog.provinces.flatMap((item) => item.places.map((place) => ({ ...place, province: item.name })))
  const cantonNames = new Map(catalog.cantons.map(({ code, name }) => [code, name]))
  const { province, canton, category, subtype, diet, cuisine, search, accessibility, services, hasHours, evidence,
    entrance, withPhotos, openNow, minRating, priceLevel, order, petFriendly, hasMenu, plants, events, accessibleOnly, ruralOnly } = filters
  const cuisines = [...new Set(places.flatMap((item) => item.cuisine_codes ?? []))]
    .sort((a, b) => cuisineLabel(a).localeCompare(cuisineLabel(b), 'es'))
  const visiblePlaces = filterPlaces(places, cantonNames, filters)
  const dish = findDish(search)
  const dishPlaces = dish ? filterPlaces(places, cantonNames, { ...filters, withPhotos: false })
    .filter((place) => place.menu_url && place.menu_preview?.some(({ dish: item }) => findDish(item) === dish)) : []
  const byCategory = places.filter((place) => !category || place.category === category)
  const subtypes = [...new Set(byCategory.map((place) => place.subtype).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'))
  const validServices = new Set(byCategory.flatMap((place) => place.services ?? []))
  const filtered = Boolean(province || canton || category || subtype || diet || cuisine || search ||
    evidence || hasHours || accessibility.length || services.length || entrance || withPhotos || openNow || minRating || priceLevel || order || petFriendly || hasMenu || plants || events || accessibleOnly || ruralOnly)
  const advancedCount = [minRating, priceLevel, entrance, subtype, diet, cuisine, hasHours, evidence, hasMenu].filter(Boolean).length
    + accessibility.length + services.length
  const currentProvince = catalog.provinces.find((item) => item.slug === province)
  const googleQuery = [
    search.trim(), plants ? 'jardines botánicos' : subtype || (!search.trim() && categories[category]),
    cuisine && `comida ${cuisineLabel(cuisine)}`,
    diet && ({ vegetarian: 'opciones vegetarianas', fully_vegan: '100 % vegano',
      vegan_options: 'opciones veganas', any_vegan: 'comida vegana', mixed: 'comida con carne y opciones vegetarianas' })[diet],
    cantonNames.get(Number(canton)), currentProvince?.name,
  ].filter(Boolean).join(', ').slice(0, 180) || 'lugares de interés'
  const googleSearchActive = search.trim().length >= 3 || Boolean(category || subtype || cuisine || diet || canton || province ||
    withPhotos || openNow || minRating || priceLevel || order)

  function changeFilters(updates) {
    setFilters((current) => ({ ...current, ...updates }))
    setLimit(pageSize)
  }

  function selectCategory(next) {
    changeFilters({ category: next, subtype: '', services: [], events: false, ...(!['nature', ''].includes(next) && { plants: false }),
      ...(next && next !== 'restaurant' ? { diet: '', cuisine: '' } : {}) })
  }
  const catalogStatus = catalog.loading ? <p role="status">Cargando el catálogo…</p> : catalog.error ? (
    <div className="panel" role="alert"><p>{catalog.error}</p><button onClick={() => {
      setCatalog((previous) => ({ ...previous, loading: true, error: '' }))
      setRetry((previous) => previous + 1)
    }}>Reintentar</button></div>
  ) : null

  if (emailAction) return <ConfirmEmail {...emailAction} />
  if (!token) return <Landing onLogin={updateSession} />

  return (
    <>
      <header className="site-header">
        <div className="shell masthead">
          <button className="brand" onClick={() => navigate('inicio')}>
            <img src={logo} alt="" />
            <span className="brand-meta">
              <span className="brand-title-row">RUTEA <span className="brand-badge">Bitácora Viva</span></span>
              <small className="brand-subtitle">Cuaderno de Exploración · C.R.</small>
            </span>
          </button>
          <nav aria-label="Principal">
            {[['inicio', 'Qué es RUTEA'], ['explorar', 'Adónde ir'], ['biodiversidad', 'Biodiversidad'], ['glosario', 'Glosario'], ['agentes', 'Agentes'], ['viajes', 'Mis viajes'], ['comunidad', 'Comunidad'], ['pasaporte', 'Mi pasaporte'], ['postales', 'Postales'], ['ayuda', 'Ayuda'], ...(['admin', 'moderator'].includes(extra.role) ? [['moderacion', 'Moderación']] : []), ...(['admin', 'auditor'].includes(extra.role) ? [['auditoria', 'Auditoría']] : [])].map(([key, label]) => (
              <button key={key} aria-current={view === key ? 'page' : undefined} onClick={() => navigate(key)}>{label}</button>
            ))}
          </nav>
          <button className="quiet" aria-label={soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'} onClick={() => {
            localStorage.setItem('rutea-sounds', soundEnabled ? 'off' : 'on')
            setSoundEnabled(!soundEnabled)
          }}>{soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
          <button className="quiet" onClick={() => updateSession('')}>Cerrar sesión</button>
        </div>
      </header>
      <div className="journal-desk">
        <main className={`journal-notebook ${['inicio', 'postales', 'ayuda'].includes(view) ? 'journal-app-pages--landing' : 'journal-app-pages'}`}>
          <div className="journal-corner-ribbon" aria-hidden="true"><span>CR &apos;26</span></div>
        {['inicio', 'postales', 'ayuda'].includes(view) && <Landing onExplore={(preset) => {
          if (preset && Object.keys(preset).length > 0) changeFilters({ ...emptyFilters, ...preset })
          navigate('explorar')
        }}
          places={places}
          token={token}
          section={({ inicio: 'portada-rutea', postales: 'postales-rutea', ayuda: 'ayuda-rutea' })[view]} />}
        {view === 'auditoria' && <Audit token={token} />}
        {view === 'moderacion' && <Moderation token={token} />}
        {view === 'inicio' && <section className="panel exhibit-invitation">
          <div><h2>Recorre RUTEA en la exposición</h2><p>Encuentra un destino, consulta un agente y descubre cómo cambia tu pasaporte con cada visita.</p></div>
          <button onClick={() => setExhibition(true)}>Iniciar recorrido guiado</button>
        </section>}
        {view === 'inicio' && <section className="panel" aria-label="Recomendado por RUTEA">
          <h2>Recomendado por RUTEA</h2>
          {extra.places.length === 0 && <p>Aún no hay lugares con suficientes visitas, favoritos y opiniones verificadas.</p>}
          {extra.places.map((place) => <article key={place.slug}>
            <h3>{place.name}</h3><RecommendationReason place={place} />
            <button className="secondary" onClick={() => { changeFilters({ ...emptyFilters, search: place.name }); navigate('explorar') }}>Buscar ficha</button>
          </article>)}
        </section>}
        {view === 'explorar' && <>
          <header className="page-heading discovery-heading">
            <div><p className="eyebrow">Explora Costa Rica</p><h1>Adónde ir</h1>
              <p>Encuentra destinos por provincia, platillo o lo que necesitas para tu visita.</p></div>
            <figure><img src={photos.beach.src} alt={photos.beach.title} />
              <figcaption><a href={photos.beach.source} target="_blank" rel="noopener noreferrer">{photos.beach.author}</a>
                {' · '}<a href={photos.beach.license} target="_blank" rel="noopener noreferrer">Licencia</a></figcaption>
            </figure>
          </header>
          {catalogStatus ?? <>
            <section className="discovery-filters" aria-label="Filtros de lugares">
            <div className="filter-bar filter-primary">
              <label className="search-field"><Search size={22} aria-hidden="true" />
                <input aria-label="Buscar lugares" maxLength={180} placeholder="Ej. comida coreana en Heredia" value={search} onChange={(event) => changeFilters({ search: event.target.value })} />
                {search && <button type="button" className="search-clear" aria-label="Borrar búsqueda" onClick={() => changeFilters({ search: '' })}><X size={17} /></button>}
              </label>
              <label className="province-field filter-region"><span><MapPin size={14} /> Provincia</span>
                <select value={province} onChange={(event) => changeFilters({ province: event.target.value, canton: '' })}>
                  <option value="">Todas las provincias</option>
                  {catalog.provinces.map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}
                </select>
              </label>
              <label className="province-field filter-region"><span> Cantón</span><select value={canton} disabled={!province} onChange={(event) => changeFilters({ canton: event.target.value })}>
                <option value="">Todos los cantones</option>{catalog.cantons.filter((item) => item.province_slug === province).map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
              </select></label>
              {!events && <button className="filter-trigger" type="button" onClick={() => filterDrawer.current?.showModal()}>
                <SlidersHorizontal size={18} /> Filtros{advancedCount > 0 && <span>{advancedCount}</span>}
              </button>}
            </div>
            <div className="category-tabs" aria-label="Tipo de lugar">
              {[['', 'Todos'], ...Object.entries(categories)].map(([key, name]) => {
                const Icon = categoryIcons[key]
                return <button key={key} type="button" aria-pressed={!events && category === key} onClick={() => selectCategory(key)}>
                  <Icon size={16} aria-hidden="true" />{name}
                </button>
              })}
              <button type="button" aria-pressed={events} onClick={() => {
                changeFilters({ ...emptyFilters, province, canton, events: !events })
              }}>Eventos próximos</button>
            </div>
            {!events && <div className="filter-toggles">
              <label><input type="checkbox" checked={plants} onChange={(event) => changeFilters({
                plants: event.target.checked, ...(event.target.checked && { category: 'nature', subtype: '', services: [], diet: '', cuisine: '' }),
              })} />Con plantas</label>
              <label><input type="checkbox" checked={entrance === 'free'} onChange={(event) => changeFilters({ entrance: event.target.checked ? 'free' : '' })} />Entrada gratuita</label>
              <label><input type="checkbox" checked={accessibleOnly} onChange={(event) => changeFilters({ accessibleOnly: event.target.checked })} /><Accessibility size={16} aria-hidden="true" /> Turismo accesible</label>
              <label><input type="checkbox" checked={ruralOnly} onChange={(event) => changeFilters({ ruralOnly: event.target.checked })} /> Rural comunitario</label>
              <label><input type="checkbox" checked={withPhotos} onChange={(event) => changeFilters({ withPhotos: event.target.checked })} /><Camera size={16} aria-hidden="true" /> Con fotos</label>
              <label><input type="checkbox" checked={openNow} onChange={(event) => changeFilters({ openNow: event.target.checked })} /><Clock3 size={16} aria-hidden="true" /> Abierto ahora</label>
              <label><input type="checkbox" checked={petFriendly} onChange={(event) => changeFilters({ petFriendly: event.target.checked })} /><PawPrint size={16} aria-hidden="true" /> Pet friendly</label>
              <button type="button" className="secondary" aria-pressed={showMap} onClick={() => setShowMap((v) => !v)}>
                <MapIcon size={16} aria-hidden="true" /> {showMap ? 'Ocultar mapa' : 'Mapa interactivo'}
              </button>
              <button type="button" className="secondary" onClick={() => {
                if (weatherDestinations) { setWeatherDestinations(null); return }
                api('explore/weather-destinations', { token }).then((d) => setWeatherDestinations(d.destinations)).catch(() => setWeatherDestinations([]))
              }}>
                <Sun size={16} aria-hidden="true" /> Destinos según clima
              </button>
              <label className="filter-sort">Orden<select value={order} onChange={(event) => changeFilters({ order: event.target.value })}>
                <option value="">Por relevancia</option><option value="recommended">Más recomendados</option>
                <option value="rating">Mayor calificación</option><option value="reviews">Más valoraciones</option>
              </select></label>
              {filtered && <button className="filter-reset" onClick={() => changeFilters(emptyFilters)}>Limpiar filtros</button>}
            </div>}
            <dialog className="filter-drawer" ref={filterDrawer} aria-labelledby="filter-drawer-title">
              <div className="filter-drawer-header"><h2 id="filter-drawer-title">Filtros de búsqueda</h2>
                <button type="button" className="search-clear" aria-label="Cerrar filtros" onClick={() => filterDrawer.current?.close()}><X size={22} /></button>
              </div>
              <div className="filter-drawer-body">
              <div className="filter-quick">
              <label className="province-field">Estrellas<select value={minRating} onChange={(event) => changeFilters({ minRating: event.target.value })}>
                <option value="">Cualquier calificación</option>
                {[3, 3.5, 4, 4.5, 5].map((value) => <option key={value} value={value}>{value.toLocaleString('es-CR')} de 5 o más</option>)}
              </select></label>
              <label className="province-field">Nivel de precios<select value={priceLevel} onChange={(event) => changeFilters({ priceLevel: event.target.value })}>
                <option value="">Cualquier precio</option>
                {Object.entries(googlePriceLabels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
              </select></label>
              <label className="province-field">Entrada<select value={entrance} onChange={(event) => changeFilters({ entrance: event.target.value })}>
                <option value="">Cualquier entrada</option><option value="free">Entrada gratuita</option><option value="paid">Entrada de pago</option>
              </select></label>
            </div>
              <div className="filter-bar filter-advanced-inputs">
              <label className="province-field">Subtipo<select value={subtype} onChange={(event) => changeFilters({ subtype: event.target.value })}>
                <option value="">Todos los subtipos</option>
                {subtypes.map((item) => <option key={item} value={item}>{item}</option>)}
              </select></label>
              {(!category || category === 'restaurant') && <>
                <label className="province-field">Menú<select value={diet} onChange={(event) => changeFilters({ diet: event.target.value })}>
                  <option value="">Cualquier menú</option><option value="fully_vegan">Solo 100 % vegano</option>
                  <option value="vegan_options">Con opciones veganas</option><option value="any_vegan">Cualquier opción vegana</option>
                  <option value="vegetarian">Con opciones vegetarianas</option>
                  <option value="mixed">Con carne y opciones veganas o vegetarianas</option>
                </select></label>
                <label className="province-field">Cocina<select value={cuisine} onChange={(event) => changeFilters({ cuisine: event.target.value })}>
                  <option value="">Todas las cocinas</option>
                  {cuisines.map((code) => <option key={code} value={code}>{cuisineLabel(code)}</option>)}
                </select></label>
              </>}
              </div>
            <fieldset className="access-filters"><legend>Accesibilidad</legend>
              {Object.entries(accessibilityLabels).map(([key, label]) => <label key={key}>
                <input type="checkbox" checked={accessibility.includes(key)} onChange={(event) => changeFilters({
                  accessibility: event.target.checked ? [...accessibility, key] : accessibility.filter((feature) => feature !== key),
                })} /> {label}
              </label>)}
            </fieldset>
            {(validServices.size > 0 || places.some((place) => place.hours)) && <fieldset className="access-filters"><legend>Servicios y horarios</legend>
              {Object.entries(serviceLabels).filter(([value]) => validServices.has(value) && value !== 'free' && value !== 'paid').map(([value, label]) => <label key={value}>
                <input type="checkbox" checked={services.includes(value)} onChange={(event) => changeFilters({
                  services: event.target.checked ? [...services, value] : services.filter((service) => value !== service),
                })} /> {label}
              </label>)}
              <label><input type="checkbox" checked={hasHours} onChange={(event) => changeFilters({ hasHours: event.target.checked })} /> Con horario registrado</label>
              <label><input type="checkbox" checked={hasMenu} onChange={(event) => changeFilters({ hasMenu: event.target.checked })} /> Con menú disponible</label>
              <label className="source-filter">Fuente<select value={evidence} onChange={(event) => changeFilters({ evidence: event.target.value })}>
                <option value="">Todas las fuentes</option><option value="editorial">Catálogo editorial</option><option value="openstreetmap">OpenStreetMap</option>
              </select></label>
            </fieldset>}
              </div>
              <div className="filter-drawer-actions">
                <button className="filter-reset" onClick={() => changeFilters(emptyFilters)}>Limpiar filtros</button>
                <button onClick={() => filterDrawer.current?.close()}>Ver resultados</button>
              </div>
            </dialog>
            </section>
            {currentProvince && <aside className="field-note"><strong>Dato de {currentProvince.name}</strong>
              <p>{currentProvince.curiosity}</p><a href={currentProvince.source_url} target="_blank" rel="noreferrer">Consultar fuente <ArrowUpRight size={14} /></a>
            </aside>}
            {events ? <Events token={token} province={province} canton={canton} search={search} /> : <>
            {showMap && <InteractiveMap token={token} places={visiblePlaces} onSelectPlace={(place) => changeFilters({ ...emptyFilters, search: place.name })} />}
            {weatherDestinations && <section className="panel" aria-label="Destinos según el clima actual" style={{ marginBottom: '18px' }}>
              <h2>Destinos según el clima actual</h2>
              <div className="card-grid place-results-grid">
                {weatherDestinations.map((d) => <article key={d.canton} className="panel">
                  <h3>{d.label}</h3>
                  {d.forecast ? <p>{d.forecast.minCelsius}–{d.forecast.maxCelsius} °C · Lluvia {d.forecast.rainProbability}%</p> : <p>Pronóstico no disponible</p>}
                  <p className="place-access">{d.suggestion}</p>
                  <button type="button" className="secondary" onClick={() => changeFilters({ ...emptyFilters, canton: String(d.canton), province: catalog.cantons.find((c) => c.code === d.canton)?.province_slug || '' })}>Ver lugares en este cantón</button>
                </article>)}
              </div>
            </section>}
            {!filtered && <section className="discovery-carousel"><h2>Postales de Costa Rica</h2><Carousel /></section>}
            <PlaceComparison places={comparison.map((slug) => places.find((place) => place.slug === slug)).filter(Boolean)}
              onRemove={(slug) => setComparison((selected) => selected.filter((item) => item !== slug))} />
            <DishResults dish={dish} places={dishPlaces} />
            {googleSearchActive && !plants && entrance !== 'free' && <GooglePlaces key={JSON.stringify([googleQuery, minRating, priceLevel, openNow])}
              token={token} query={googleQuery} minRating={minRating} priceLevel={priceLevel}
              withPhotos={withPhotos} openNow={openNow} order={order} onRemovePhotoFilter={() => changeFilters({ withPhotos: false })}
              hasLocalFilters={Boolean(accessibility.length || services.length || hasHours || evidence || entrance || petFriendly || hasMenu || diet === 'mixed')} />}
            {(plants || entrance === 'free') && <p className="place-access">Mostramos fichas del catálogo con información documentada para este filtro.</p>}
            {Boolean(minRating || priceLevel || openNow || order) && <p className="place-access">Las estrellas, los precios, la apertura en tiempo real y el orden por valoraciones se aplican a los resultados en vivo.</p>}
            <div className="section-title"><h2>Catálogo RUTEA</h2><span role="status">{visiblePlaces.length} {visiblePlaces.length === 1 ? 'lugar' : 'lugares'}</span></div>
            {visiblePlaces.length === 0 && (withPhotos
              ? <div className="photo-filter-empty"><p>No hay fichas con foto verificada para estos filtros.</p>
                <button className="secondary" onClick={() => changeFilters({ withPhotos: false })}>Quitar «Con fotos»</button></div>
              : <p>El catálogo aún no tiene lugares que cumplan todos estos filtros.</p>)}
            <div className="card-grid place-results-grid">{visiblePlaces.slice(0, limit).map((place) => (
              <PlaceCard key={place.slug} place={place} token={token} canton={cantonNames.get(place.canton_code)}
                compared={comparison.includes(place.slug)} onCompare={() => setComparison((selected) =>
                  selected.includes(place.slug) ? selected.filter((slug) => slug !== place.slug) : [...selected.slice(-1), place.slug])}
                onAgent={(id, prompt) => {
                  setAgentLaunch({ id, prompt, province: place.province_slug, canton: place.canton_code })
                  navigate('agentes')
                }}
                onVisit={() => { setDestination(place.slug); navigate('pasaporte') }} />
            ))}</div>
            {visiblePlaces.length > limit && <button className="secondary load-more" onClick={() => setLimit((count) => count + pageSize)}>Cargar más lugares</button>}
            <p className="osm-attribution">Datos cartográficos © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">colaboradores de OpenStreetMap</a>.</p>
            </>}
          </>}
        </>}
        {view === 'viajes' && (catalogStatus ?? <Trips token={token} provinces={catalog.provinces} cantons={catalog.cantons} places={places}
          onVisitCatalog={(name) => { changeFilters({ ...emptyFilters, search: name }); navigate('explorar') }} />)}
        {view === 'biodiversidad' && (catalogStatus ?? <Biodiversity token={token} places={places} />)}
        {view === 'comunidad' && (catalogStatus ?? <Community token={token} role={extra.role} provinces={catalog.provinces} places={places} />)}
        {view === 'agentes' && <Agents launch={agentLaunch} token={token} provinces={catalog.provinces} cantons={catalog.cantons} openPassport={() => navigate('pasaporte')} />}
        {view === 'glosario' && (catalogStatus ?? <Glossary terms={catalog.glossary} provinces={catalog.provinces} />)}
        {view === 'pasaporte' && <AccountRemoval token={token} onRemoved={() => updateSession('')} />}
        {view === 'pasaporte' && <Passport token={token} updateSession={updateSession} catalog={catalog}
          catalogStatus={catalogStatus} places={places} destination={destination} clearDestination={() => setDestination('')} />}
        </main>
      </div>
      <footer className="site-footer">
        <div className="shell">
          <div className="footer-grid">
            <div className="footer-col">
              <div className="footer-brand-row">
                <strong>RUTEA</strong>
                <span className="footer-edition-tag">C.R. Edición</span>
              </div>
              <p>Bitácora de expedición y guía viva de Costa Rica. Destinos documentados, glosario cultural y pasaporte digital.</p>
              <p className="folio-code">San José, C.R. · 9.9281° N, 84.0907° W</p>
            </div>
            <div className="footer-col">
              <h3>Compromiso Silvestre</h3>
              <p>Turismo responsable sin dejar rastro, respeto a la biodiversidad costarricense y protección de datos bajo la Ley 8968.</p>
            </div>
            <div className="footer-col">
              <h3>Rutas y Archivo</h3>
              <ul className="footer-links">
                <li><a href="/privacidad.html">Política de privacidad</a></li>
                <li><a href="/terminos.html">Términos de uso</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h3>Estado de Bitácora</h3>
              <div className="footer-status-box">
                <div className="footer-status-head">
                  <span>Catálogo Activo</span>
                  <span className="live-dot" aria-hidden="true" />
                </div>
                <p>7 provincias y 84 cantones documentados con fuentes verificadas.</p>
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 RUTEA Bitácora de Expedición Costa Rica.</span>
            <div className="footer-bottom-links">
              <a href="/privacidad.html">Privacidad Ley 8968</a>
              <a href="/terminos.html">Términos</a>
            </div>
          </div>
        </div>
      </footer>
      {exhibition && <Exhibition onNavigate={navigate} onClose={() => setExhibition(false)} />}
    </>
  )
}
