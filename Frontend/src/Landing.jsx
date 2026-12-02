import { useEffect, useRef, useState } from 'react'
import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CloudRain,
  Flame,
  Heart,
  Leaf,
  MapPin,
  Mountain,
  Navigation,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trees,
} from 'lucide-react'
import Account from './Account'
import LiveMapSection from './LiveMapSection'
import { catalogPhoto, photos } from './media'
import logo from './assets/rutea-logo.svg'

const dailyRecommendations = [
  {
    title: 'Volcán Arenal',
    location: 'La Fortuna, Alajuela · Parque Nacional',
    coords: '10.4633° N, 84.7032° W',
    weather: '24°C · Brisa de montaña',
    note: 'Aquí comienza la próxima aventura.',
    folio: 'Folio #CR-AR-01',
    photo: photos.volcano,
    preset: { search: 'Arenal' },
  },
  {
    title: 'Canales de Tortuguero',
    location: 'Pococí, Limón · Caribe Norte',
    coords: '10.5432° N, 83.5024° W',
    weather: '27°C · Brisa caribeña',
    note: 'Navega entre canales y selva viva.',
    folio: 'Folio #CR-TG-02',
    photo: photos.forest,
    preset: { province: 'limon' },
  },
  {
    title: 'Playa Espadilla Sur, Manuel Antonio',
    location: 'Quepos, Puntarenas · Pacífico Central',
    coords: '9.3892° N, 84.1417° W',
    weather: '28°C · Sol costero',
    note: 'Selva, mar y pasarelas accesibles.',
    folio: 'Folio #CR-MA-03',
    photo: photos.beach,
    preset: { search: 'Manuel Antonio' },
  },
  {
    title: 'Museo Nacional de Costa Rica',
    location: 'San José Centro · Patrimonio Histórico',
    coords: '9.9327° N, 84.0719° W',
    weather: '22°C · Valle Central',
    note: 'Historia viva y jardín de mariposas.',
    folio: 'Folio #CR-MN-04',
    photo: photos.national,
    preset: { search: 'Museo Nacional' },
  },
  {
    title: 'Sitio Museo Finca 6',
    location: 'Osa, Puntarenas · Patrimonio UNESCO',
    coords: '8.9108° N, 83.4769° W',
    weather: '29°C · Valle del Diquís',
    note: 'Esferas milenarias en su sitio original.',
    folio: 'Folio #CR-F6-05',
    photo: catalogPhoto('sitio-museo-finca-6-palmar-sur-de-osa') ?? photos.sphere,
    preset: { search: 'Finca 6' },
  },
  {
    title: 'Museo del Jade',
    location: 'San José Centro · Cultura Precolombina',
    coords: '9.9331° N, 84.0728° W',
    weather: '21°C · Plan cultural',
    note: 'Arte ancestral en el corazón de la capital.',
    folio: 'Folio #CR-MJ-06',
    photo: photos.jade,
    preset: { search: 'Jade' },
  },
  {
    title: 'Parque de la Paz',
    location: 'San José · Lago y Senderos Urbanos',
    coords: '9.9145° N, 84.0724° W',
    weather: '23°C · Tarde despejada',
    note: 'Un respiro verde sin salir de la ciudad.',
    folio: 'Folio #CR-PP-07',
    photo: catalogPhoto('osm-way-371504082') ?? photos.forest,
    preset: { search: 'Parque de la Paz' },
  },
]

function getDailyRecommendation() {
  const now = new Date()
  const dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)
  const pick = dailyRecommendations[((dayNumber % dailyRecommendations.length) + dailyRecommendations.length) % dailyRecommendations.length]
  const dateLabel = new Intl.DateTimeFormat('es-CR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
    .format(now)
    .replaceAll('.', '')
    .toUpperCase()
  return { ...pick, dateLabel }
}

const slides = [
  {
    ...photos.forest,
    category: 'Flora y Canales',
    location: 'Tortuguero, Limón',
    coords: '10.5432° N, 83.5024° W',
    caption: 'Laberinto de canales navegables rodeados de bosque húmedo tropical y vida silvestre del Caribe.',
  },
  {
    ...photos.volcano,
    category: 'Geología y Selva',
    location: 'La Fortuna, Alajuela',
    coords: '10.4633° N, 84.7032° W',
    caption: 'Cono volcánico emblemático flanqueado por bosques lluviosos, senderos de lava y aguas termales.',
  },
  {
    ...photos.national,
    category: 'Historia y Patrimonio',
    location: 'San José Centro',
    coords: '9.9327° N, 84.0719° W',
    caption: 'Antiguo Cuartel Bellavista, memoria histórica de la abolición del ejército y mariposario urbano.',
  },
  {
    ...photos.jade,
    category: 'Cultura Precolombina',
    location: 'San José Centro',
    coords: '9.9331° N, 84.0728° W',
    caption: 'Colección de jade arqueológico americano y arte ancestral de los pueblos originarios de Costa Rica.',
  },
  {
    ...photos.sloth,
    category: 'Fauna Emblemática',
    location: 'Bosques Tropicales',
    coords: '9.7489° N, 83.7534° W',
    caption: 'Símbolo nacional de la fauna silvestre, habitante tranquilo del dosel de guarumos y selvas húmedas.',
  },
  {
    ...photos.ginger,
    category: 'Flora Tropical',
    location: 'Corredores Biológicos',
    coords: '10.1200° N, 84.2100° W',
    caption: 'Alpinia purpurata, flor vibrante de los bosques húmedos que atrae colibríes durante todo el año.',
  },
  {
    ...photos.beach,
    category: 'Pacífico Central',
    location: 'Manuel Antonio, Puntarenas',
    coords: '9.3892° N, 84.1417° W',
    caption: 'Bahía de arena clara bordeada por selva tropical costera, pasarelas accesibles y arrecifes.',
  },
  {
    ...photos.sphere,
    category: 'Patrimonio UNESCO',
    location: 'Valle del Diquís, Osa',
    coords: '8.9108° N, 83.4769° W',
    caption: 'Esculturas líticas casi perfectas creadas por las sociedades cacicales del sur de Costa Rica.',
  },
]

const moodCards = [
  {
    id: 'TAG #01',
    title: 'Quiero desconectarme',
    description: 'Paz en la selva, cabinas remotas, baños de bosque y sonido de lluvia tropical.',
    metric: '28 senderos silenciosos',
    icon: Trees,
    variant: 'moss',
    preset: { category: 'nature' },
  },
  {
    id: 'TAG #02',
    title: 'Aventura',
    description: 'Rafting, miradores volcánicos, cataratas y ascensos a crestas montañosas.',
    metric: '42 expediciones activas',
    icon: Mountain,
    variant: 'terracotta',
    preset: { category: 'nature', search: 'volcán' },
  },
  {
    id: 'TAG #03',
    title: 'Plan romántico',
    description: 'Atardeceres en el Pacífico, pozas termales privadas y refugios bajo el dosel.',
    metric: '19 refugios íntimos',
    icon: Heart,
    variant: 'coral',
    preset: { category: 'lodging' },
  },
  {
    id: 'TAG #04',
    title: 'Viaje accesible',
    description: 'Senderos universales en Manuel Antonio y parques con rampas y señalética adaptada.',
    metric: '14 rutas certificadas 7600',
    icon: Accessibility,
    variant: 'lagoon',
    badge: 'Ley 7600',
    preset: { accessibility: ['wheelchair'] },
  },
  {
    id: 'TAG #05',
    title: 'Plan con lluvia',
    description: 'Museos patrimoniales, talleres de cacao, café chorreado y gastronomía tradicional.',
    metric: '22 paradas acogedoras',
    icon: CloudRain,
    variant: 'sky',
    preset: { category: 'culture' },
  },
  {
    id: 'TAG #06',
    title: 'Algo cerca',
    description: 'Escapadas de un solo día desde San José, Cartago y las faldas templadas de Heredia.',
    metric: '35 viajes cortos',
    icon: Navigation,
    variant: 'gold',
    preset: { province: 'san-jose' },
  },
]

const frequentQueries = [
  { label: 'Volcán Arenal', preset: { search: 'Arenal' } },
  { label: 'Manuel Antonio', preset: { search: 'Manuel Antonio' } },
  { label: 'Museo del Jade', preset: { search: 'Jade' } },
  { label: 'Olla de carne', preset: { search: 'olla de carne' } },
]

const featuredPostcards = [
  {
    id: 'arenal',
    category: 'biodiversidad',
    stamp: 'SELLO #CR-08 · VOLCÁN Y SELVA',
    stampTone: 'lagoon',
    coords: '10.4633° N, 84.7032° W',
    region: 'Alajuela',
    park: 'P.N. Volcán Arenal',
    title: 'Volcán Arenal y Senderos de Heliconias',
    description: 'Coloso cónico rodeado de bosque lluvioso, aguas termales naturales y miradores de coladas históricas.',
    fee: 'Tarifa: Regulada',
    access: 'Miradores accesibles',
    updated: 'Catálogo verificado',
    rating: '4.9',
    photo: photos.volcano,
    tilt: 'tilt-left',
    preset: { search: 'Arenal' },
  },
  {
    id: 'tortuguero',
    category: 'cascadas',
    stamp: 'SELLO #CR-22 · CANALES Y FAUNA',
    stampTone: 'forest',
    coords: '10.5432° N, 83.5024° W',
    region: 'Limón',
    park: 'P.N. Tortuguero',
    title: 'Bosque junto al agua en Tortuguero',
    description: 'Laberinto de canales navegables donde habitan perezosos, monos aulladores, aves tropicales y tortugas marinas.',
    fee: 'Acceso fluvial',
    access: 'Guías locales',
    updated: 'Catálogo verificado',
    rating: '4.8',
    photo: photos.forest,
    tilt: 'tilt-right',
    preset: { province: 'limon' },
  },
  {
    id: 'manuel-antonio',
    category: 'playas',
    stamp: 'SELLO #CR-03 · RESERVA OFICIAL',
    stampTone: 'earth',
    coords: '9.3892° N, 84.1417° W',
    region: 'Puntarenas',
    park: 'Pacífico Central',
    title: 'Playa Espadilla Sur y Punta Catedral',
    description: 'Encuentro perfecto entre selva tropical costera, pasarelas adaptadas y playas cristalinas del Pacífico.',
    fee: 'Tarifa: Regulada',
    access: 'Pasarelas Ley 7600',
    updated: 'Catálogo verificado',
    rating: '4.9',
    photo: photos.beach,
    tilt: 'tilt-left-soft',
    preset: { search: 'Manuel Antonio' },
  },
]

const postcardTabs = [
  { id: 'todos', label: 'Todos' },
  { id: 'biodiversidad', label: 'Biodiversidad' },
  { id: 'cascadas', label: 'Canales y Ríos' },
  { id: 'playas', label: 'Playas' },
]

export default function Landing({ onLogin, onExplore, section, places = [], token = '' }) {
  const [register, setRegister] = useState(false)
  const [quickSearch, setQuickSearch] = useState('')
  const [quickProvince, setQuickProvince] = useState('')
  const [postcardFilter, setPostcardFilter] = useState('todos')
  const [savedPostcards, setSavedPostcards] = useState(() => new Set())
  const [dailyPick] = useState(() => getDailyRecommendation())
  const rootRef = useRef(null)

  const visiblePostcards =
    postcardFilter === 'todos'
      ? featuredPostcards
      : featuredPostcards.filter((card) => card.category === postcardFilter)

  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [section])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const items = root.querySelectorAll('.reveal')
    if (typeof IntersectionObserver === 'undefined') {
      items.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.1, rootMargin: '0px 0px -24px 0px' },
    )
    items.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  function openAccount(create) {
    setRegister(create)
    document.getElementById('acceso')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function launchDiscovery(preset = {}) {
    if (onExplore) {
      onExplore(preset)
    } else {
      openAccount(true)
    }
  }

  function handleSurprise() {
    const picks = [
      { province: 'guanacaste', category: 'nature' },
      { province: 'limon', category: 'nature' },
      { province: 'puntarenas', category: 'nature' },
      { category: 'culture' },
      { category: 'restaurant' },
    ]
    const randomPick = picks[Math.floor(Math.random() * picks.length)]
    launchDiscovery(randomPick)
  }

  function handleQuickSearch(event) {
    event.preventDefault()
    launchDiscovery({
      ...(quickSearch.trim() ? { search: quickSearch.trim() } : {}),
      ...(quickProvince ? { province: quickProvince } : {}),
    })
  }

  function toggleSavedPostcard(id) {
    setSavedPostcards((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const heroSection = (
    <section id="portada-rutea" className={`landing-hero ${onLogin ? 'landing-hero--public' : 'landing-hero--cover'}`}>
      <img className="landing-cover" src={photos.forest.src} alt="" fetchPriority="high" />
      <div className="landing-hero-inner">
        <div className="hero-telemetry-bar">
          <div className="hero-telemetry-left">
            <span className="glass-forest telemetry-tag">
              <Bookmark size={13} aria-hidden="true" />
              ENTRADA DE BITÁCORA Nº 001 · COSTA RICA
            </span>
            <span className="hero-handwriting">— &ldquo;Conociendo lo nuestro&rdquo;</span>
          </div>
          <div className="glass-forest telemetry-coords">
            <span className="live-dot" aria-hidden="true" />
            <span>9°44&apos;51&quot; N, 84°14&apos;02&quot; O</span>
          </div>
        </div>

        <div className="hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              Bitácora viva de exploración
            </p>
            <h1>
              Tu próxima historia <span className="hero-accent-word">empieza aquí</span>.
            </h1>
            <p className="hero-lead">
              Descubre destinos por provincia y cantón, consulta agentes locales y guarda cada visita como un sello en
              tu pasaporte de Costa Rica.
            </p>

            {/* Dock de búsqueda con Glassmorphism cálido */}
            <form className="hero-glass-dock glass-ivory" onSubmit={handleQuickSearch}>
              <div className="hero-dock-fields">
                <label className="hero-dock-input">
                  <Search size={18} aria-hidden="true" />
                  <input
                    aria-label="Buscar sendero, volcán, museo o platillo"
                    placeholder="Volcán, parque nacional, soda o museo..."
                    value={quickSearch}
                    onChange={(event) => setQuickSearch(event.target.value)}
                  />
                </label>
                <label className="hero-dock-select">
                  <MapPin size={16} aria-hidden="true" />
                  <select
                    aria-label="Elegir provincia"
                    value={quickProvince}
                    onChange={(event) => setQuickProvince(event.target.value)}
                  >
                    <option value="">Todas las provincias</option>
                    <option value="san-jose">San José</option>
                    <option value="alajuela">Alajuela</option>
                    <option value="cartago">Cartago</option>
                    <option value="heredia">Heredia</option>
                    <option value="guanacaste">Guanacaste</option>
                    <option value="puntarenas">Puntarenas</option>
                    <option value="limon">Limón</option>
                  </select>
                </label>
                <button type="submit" className="hero-dock-submit">
                  <span>{onExplore ? 'Registrar en ruta' : 'Empezar bitácora'}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>

              <div className="hero-frequent-row">
                <span className="hero-frequent-label">Frecuentes:</span>
                {frequentQueries.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="hero-chip"
                    onClick={() => launchDiscovery(item.preset)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </form>

            <div className="landing-actions">
              <button type="button" onClick={() => launchDiscovery()}>
                <span>{onExplore ? 'Abrir catálogo completo' : 'Crear mi cuenta gratis'}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              {onLogin && (
                <button type="button" className="landing-outline glass-forest" onClick={() => openAccount(false)}>
                  Ya tengo una cuenta
                </button>
              )}
            </div>
          </div>

          {/* Postal física flotante: Recomendación del día actual */}
          <div className="hero-postcard-col">
            <article className="hero-postcard">
              <span className="washi-tape washi-tape-top" aria-hidden="true" />
              <span className="washi-tape washi-tape-bottom" aria-hidden="true" />
              <div className="hero-postcard-media">
                <img src={dailyPick.photo.src} alt={dailyPick.title} />
                <div className="postcard-stamp glass-forest" aria-hidden="true">
                  <small>RECOMENDADO DE HOY · {dailyPick.dateLabel}</small>
                  <strong>DESTINO DEL DÍA</strong>
                  <span>{dailyPick.coords}</span>
                </div>
                <div className="postcard-weather glass-forest">
                  <Sun size={14} aria-hidden="true" />
                  <span>{dailyPick.weather}</span>
                </div>
              </div>
              <div className="hero-postcard-body">
                <div className="postcard-location">
                  <MapPin size={13} aria-hidden="true" />
                  <span>{dailyPick.location}</span>
                </div>
                <div className="hero-postcard-title-row">
                  <h3>{dailyPick.title}</h3>
                  <button
                    type="button"
                    className="hero-postcard-go"
                    aria-label={`Explorar ${dailyPick.title}`}
                    title="Explorar destino del día"
                    onClick={() => launchDiscovery(dailyPick.preset)}
                  >
                    <ArrowRight size={15} />
                  </button>
                </div>
                <div className="postcard-footer">
                  <span className="handwriting-note">&ldquo;{dailyPick.note}&rdquo;</span>
                  <span className="folio-code">{dailyPick.folio}</span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
      <PhotoCredit photo={photos.forest} />
    </section>
  )

  const notebookBody = (
    <>
      {/* =====================================================================
          PÁGINA 1 (P01): ¿QUÉ TE GUSTARÍA VIVIR HOY? (7 TARJETAS DE CAMPO)
          ===================================================================== */}
      <section id="sensaciones-rutea" className="notebook-page notebook-page-tinted reveal">
        <div className="rubber-stamp-float rubber-stamp-frog" aria-hidden="true">
          <div className="rubber-stamp-circle rubber-stamp-moss">
            <Leaf size={18} />
            <span>AGALYCHNIS</span>
          </div>
          <span className="handwriting-note">&ldquo;De aquí para allá&rdquo;</span>
        </div>

        <div className="page-section-head">
          <div>
            <span className="craft-tag">Inspiración Intuitiva · Libreta de Campo</span>
            <h2>¿Qué te gustaría vivir hoy?</h2>
            <p>Filtra por energía, clima y sensaciones del momento en la geografía tica.</p>
          </div>
          <span className="coord-readout">
            <span className="live-dot" aria-hidden="true" />7 Estados de ánimo seleccionables
          </span>
        </div>

        <div className="mood-specimen-grid">
          {moodCards.map((mood, index) => {
            const Icon = mood.icon
            return (
              <button
                key={mood.id}
                type="button"
                className={`specimen-card specimen-${mood.variant} reveal reveal-delay-${(index % 4) + 1}`}
                onClick={() => launchDiscovery(mood.preset)}
              >
                {mood.badge && (
                  <span className="ley7600-ribbon">
                    <span className="live-dot" aria-hidden="true" />
                    {mood.badge}
                  </span>
                )}
                <div className="specimen-top">
                  <span className="specimen-icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="specimen-tag">{mood.id}</span>
                </div>
                <div className="specimen-body">
                  <h3>{mood.title}</h3>
                  <p>{mood.description}</p>
                </div>
                <div className="specimen-foot">
                  <span>{mood.metric}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </div>
              </button>
            )
          })}

          {/* Tarjeta 7 ancha: RADAR SECRETO · Sorpréndeme */}
          <button type="button" className="specimen-surprise reveal reveal-delay-3" onClick={handleSurprise}>
            <div className="surprise-top">
              <div>
                <div className="surprise-badges">
                  <span className="surprise-icon">
                    <Sparkles size={20} aria-hidden="true" />
                  </span>
                  <span className="radar-pill">RADAR SECRETO</span>
                </div>
                <h3>Sorpréndeme</h3>
                <p>
                  Rutas ocultas, pozas color esmeralda y comunidades auténticas fuera del circuito masivo.
                </p>
              </div>
              <div className="surprise-seal" aria-hidden="true">
                <small>SORPRESA</small>
                <Flame size={18} />
                <span>RUTEA</span>
              </div>
            </div>
            <div className="surprise-foot">
              <span>Ruta aleatoria curada por exploradores locales</span>
              <ArrowRight size={18} aria-hidden="true" />
            </div>
          </button>
        </div>
      </section>

      {/* =====================================================================
          PÁGINA 3 (P01): MAPA VIVO REAL (OPENSTREETMAP + API RUTEA)
          ===================================================================== */}
      <LiveMapSection onExplore={launchDiscovery} places={places} token={token} />

      {/* =====================================================================
          PÁGINA 4 (P01): POSTALES PARA GUARDAR + CARRUSEL DINÁMICO
          ===================================================================== */}
      <section id="postales-rutea" className="notebook-page notebook-page-tinted reveal">
        <div className="page-section-head">
          <div>
            <span className="craft-tag">Colección Documentada · Postales Físicas</span>
            <h2>Postales para guardar</h2>
            <p>Destinos documentados con información verificada por exploradores locales y SINAC.</p>
          </div>
          <div className="postcard-filters" role="tablist" aria-label="Filtrar postales">
            {postcardTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={postcardFilter === tab.id}
                className={postcardFilter === tab.id ? 'is-active' : ''}
                onClick={() => setPostcardFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="collectible-grid">
          {visiblePostcards.map((card) => {
            const liked = savedPostcards.has(card.id)
            return (
              <article key={card.id} className={`collectible-card ${card.tilt}`}>
                <div className={`airmail-ribbon ribbon-${card.stampTone}`} aria-hidden="true" />
                <div className="collectible-media">
                  <img src={card.photo.src} alt={card.title} loading="lazy" />
                  <span className={`collectible-seal seal-${card.stampTone}`}>{card.stamp}</span>
                  <button
                    type="button"
                    className={`collectible-heart ${liked ? 'is-liked' : ''}`}
                    aria-label={liked ? 'Quitar postal de guardadas' : 'Guardar postal'}
                    aria-pressed={liked}
                    onClick={() => toggleSavedPostcard(card.id)}
                  >
                    <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
                  </button>
                  <span className="collectible-coords glass-forest">{card.coords}</span>
                </div>
                <div className="collectible-body">
                  <div className="collectible-region">
                    <span>{card.region}</span>
                    <strong>{card.park}</strong>
                  </div>
                  <h3>{card.title}</h3>
                  <p>{card.description}</p>
                  <div className="collectible-meta-box">
                    <div>
                      <span>{card.fee}</span>
                      <strong className="meta-good">
                        <span className="live-dot" aria-hidden="true" />
                        {card.access}
                      </strong>
                    </div>
                    <div className="meta-divider">
                      <span>{card.updated}</span>
                      <strong>★ {card.rating}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="collectible-cta"
                    onClick={() => launchDiscovery(card.preset)}
                  >
                    Ver detalles de expedición
                  </button>
                </div>
              </article>
            )
          })}
        </div>

        <div className="notebook-carousel-block">
          <Carousel />
        </div>
      </section>

      {/* =====================================================================
          PÁGINA 5 (P02): ENTRADA DE EXPLORADOR — LIBRETA ABIERTA DE ACCESO
          ===================================================================== */}
      {onLogin && (
        <section id="acceso" className="notebook-page reveal">
          <div className="page-section-head">
            <div>
              <span className="craft-tag">Punto de Control · Aduana de Montaña</span>
              <h2>Crea tu libreta RUTEA</h2>
              <p>Inicia sesión para desbloquear el catálogo completo, los 8 agentes y tu pasaporte digital.</p>
            </div>
            <span className="handwriting-note">¡Pura Vida, explorador! Registra tu huella.</span>
          </div>
          <Account register={register} setRegister={setRegister} onLogin={onLogin} />
        </section>
      )}

      {/* =====================================================================
          PÁGINA 6: PREGUNTAS FRECUENTES & PRIVACIDAD LEY 8968
          ===================================================================== */}
      <section id="ayuda-rutea" className="notebook-page notebook-page-last reveal">
        <div className="landing-help-grid">
          <div>
            <span className="craft-tag">Ayuda del Viajero</span>
            <h2>Preguntas frecuentes</h2>
            <div className="landing-faq">
              <details>
                <summary>¿Necesito crear una cuenta?</summary>
                <p>
                  La portada, las postales y las páginas legales son públicas. Inicia sesión para usar el catálogo, el
                  glosario, los agentes y tu pasaporte digital.
                </p>
              </details>
              <details>
                <summary>¿Cómo registro una visita en mi pasaporte?</summary>
                <p>
                  Abre cualquier ficha en «Adónde ir», pulsa «Registrar visita» y guarda la fecha desde tu pasaporte para
                  desbloquear sellos por provincia y cantón.
                </p>
              </details>
              <details>
                <summary>¿Qué hago si faltan horarios, precios o datos de acceso?</summary>
                <p>Revisa los enlaces oficiales de la ficha y confirma los detalles con el lugar antes de visitarlo.</p>
              </details>
            </div>
          </div>

          <aside className="panel glass-ivory legal-card" id="legal-rutea">
            <span className="specimen-icon">
              <ShieldCheck size={20} aria-hidden="true" />
            </span>
            <h3>Privacidad y términos (Ley 8968)</h3>
            <p>
              Tu bitácora es privada. Respetamos tus derechos de acceso, rectificación y supresión de datos en cualquier
              momento.
            </p>
            <nav className="place-actions" aria-label="Información legal">
              <a className="rutea-action" href="/privacidad.html">
                Política de privacidad
              </a>
              <a className="rutea-action" href="/terminos.html">
                Términos de uso
              </a>
            </nav>
          </aside>
        </div>
      </section>
    </>
  )

  /* Cuando ya hay sesión iniciada, App.jsx ya envuelve en .journal-desk > .journal-notebook */
  if (!onLogin) {
    return (
      <div className="landing" ref={rootRef}>
        {heroSection}
        {notebookBody}
      </div>
    )
  }

  /* Vista pública (sin sesión): Header Deep Forest + Hero inmersivo + Libreta física + Footer */
  return (
    <div className="landing" ref={rootRef}>
      <header className="landing-header">
        <div className="shell landing-nav">
          <a className="landing-brand" href="#portada-rutea">
            <img src={logo} alt="" />
            <span className="brand-meta">
              <span className="brand-title-row">
                RUTEA <span className="brand-badge">Bitácora Viva</span>
              </span>
              <small className="brand-subtitle">Cuaderno de Exploración · C.R.</small>
            </span>
          </a>
          <nav className="landing-links" aria-label="Información de RUTEA">
            <a className="is-current" href="#portada-rutea">
              <span className="live-dot" aria-hidden="true" /> Bitácora
            </a>
            <a href="#sensaciones-rutea">Sensaciones</a>
            <a href="#que-es-rutea">Mapa Vivo</a>
            <a href="#postales-rutea">Postales</a>
            <a href="#ayuda-rutea">Ayuda</a>
          </nav>
          <button className="landing-cta-header" onClick={() => openAccount(false)}>
            Iniciar sesión
          </button>
        </div>
      </header>

      {heroSection}

      <div className="journal-desk journal-desk--overlap">
        <main className="journal-notebook">
          <div className="journal-corner-ribbon" aria-hidden="true">
            <span>CR &apos;26</span>
          </div>
          {notebookBody}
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
              <p>
                Bitácora de expedición y cartografía viva de Costa Rica. Respaldo para exploradores conscientes, rutas de
                montaña y pasaporte digital.
              </p>
              <p className="folio-code">San José, C.R. · 9.9281° N, 84.0907° W</p>
            </div>
            <div className="footer-col">
              <h3>Compromiso Silvestre</h3>
              <p>
                Promovemos el turismo responsable sin dejar rastro, la accesibilidad universal (Ley 7600) y la protección
                de tu privacidad (Ley 8968).
              </p>
            </div>
            <div className="footer-col">
              <h3>Rutas &amp; Archivo</h3>
              <ul className="footer-links">
                <li><a href="#portada-rutea">Entrada de Bitácora</a></li>
                <li><a href="#sensaciones-rutea">Estados de ánimo</a></li>
                <li><a href="#postales-rutea">Postales para guardar</a></li>
                <li><a href="#acceso">Acceder o crear libreta</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h3>Estado de Red de Rutas</h3>
              <div className="footer-status-box">
                <div className="footer-status-head">
                  <span>Boletín de Expedición</span>
                  <span className="live-dot" aria-hidden="true" />
                </div>
                <p>Senderos de altura húmedos pero transitables. 7 provincias y 84 cantones documentados.</p>
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 RUTEA Bitácora de Expedición Costa Rica. Todos los derechos reservados.</span>
            <div className="footer-bottom-links">
              <a href="/privacidad.html">Política de privacidad</a>
              <a href="/terminos.html">Términos de uso</a>
              <a href="#ayuda-rutea">Preguntas frecuentes</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

function PhotoCredit({ photo }) {
  return (
    <span className="photo-credit">
      <a href={photo.source} target="_blank" rel="noreferrer">
        {photo.author}
      </a>
      {' · '}
      <a href={photo.license} target="_blank" rel="noreferrer">
        Creative Commons
      </a>
    </span>
  )
}

export function Carousel() {
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const photo = slides[slide]
  const step = (offset) => setSlide((index) => (index + offset + slides.length) % slides.length)

  useEffect(() => {
    if (paused) return undefined
    const timer = window.setInterval(() => {
      setSlide((index) => (index + 1) % slides.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [paused])

  return (
    <div
      className="landing-carousel"
      aria-roledescription="carrusel"
      aria-label="Postales de Costa Rica"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <figure className="carousel-stage">
        <div className="carousel-media-stack">
          {slides.map((item, index) => (
            <img
              key={item.src}
              src={item.src}
              alt={item.title}
              loading={index === 0 ? 'eager' : 'lazy'}
              className={index === slide ? 'is-active' : ''}
              aria-hidden={index !== slide}
            />
          ))}
        </div>

        <div className="carousel-top-overlay">
          <span className="carousel-category-pill glass-forest">
            <Sparkles size={12} aria-hidden="true" />
            {photo.category}
          </span>
          <span className="carousel-location-pill glass-forest">
            <MapPin size={12} aria-hidden="true" />
            {photo.location} · {photo.coords}
          </span>
        </div>

        {/* Panel glass fijo con información completa de la imagen */}
        <figcaption className="carousel-info-bar glass-forest" aria-live="polite">
          <div className="carousel-progress-track" aria-hidden="true">
            <span
              key={`${slide}-${paused ? 'paused' : 'playing'}`}
              className={`carousel-progress-fill ${paused ? 'is-paused' : ''}`}
            />
          </div>

          <div className="carousel-info-copy" key={photo.src}>
            <div className="carousel-meta-line">
              <span className="carousel-index-badge">
                POSTAL {String(slide + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
              <span className="carousel-auto-badge">
                <span className="live-dot" aria-hidden="true" />
                {paused ? 'En pausa' : 'Automático'}
              </span>
            </div>
            <strong>{photo.title}</strong>
            <p className="carousel-description">{photo.caption}</p>
            <PhotoCredit photo={photo} />
          </div>

          <div className="carousel-controls">
            <button
              type="button"
              aria-label={paused ? 'Reanudar carrusel automático' : 'Pausar carrusel automático'}
              title={paused ? 'Reanudar' : 'Pausar'}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
            <button type="button" aria-label="Foto anterior" title="Anterior" onClick={() => step(-1)}>
              <ArrowLeft size={18} />
            </button>
            <button type="button" aria-label="Foto siguiente" title="Siguiente" onClick={() => step(1)}>
              <ArrowRight size={18} />
            </button>
          </div>
        </figcaption>
      </figure>

      {/* Tira de miniaturas interactivas + puntos */}
      <div className="carousel-filmstrip" role="tablist" aria-label="Elegir postal">
        {slides.map((item, index) => (
          <button
            key={item.title}
            type="button"
            role="tab"
            aria-selected={index === slide}
            aria-label={`Ver ${item.title}`}
            className={`carousel-thumb-btn ${index === slide ? 'is-active' : ''}`}
            onClick={() => setSlide(index)}
          >
            <img src={item.src} alt="" loading="lazy" />
            <span>{item.location.split(',')[0]}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
