import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  Accessibility,
  ArrowRight,
  Bookmark,
  CloudRain,
  Compass,
  Database,
  Flame,
  Heart,
  Leaf,
  MapPin,
  Mountain,
  Navigation,
  Search,
  ShieldCheck,
  Sparkles,
  Stamp,
  Sun,
  Trees,
} from 'lucide-react'
const LiveMapSection = lazy(() => import('./LiveMapSection'))
import PassportStamp from './PassportStamp'
import { CUSTOM_STAMPS, STAMP_COLLECTIONS } from './data/sellosManifest'
import { triggerDropletBurst } from './utils/burst'
import { catalogPhoto, photos } from './media'
import SmartNavbar from './SmartNavbar'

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
    photo: photos.forest,
    preset: { category: 'nature' },
  },
  {
    id: 'TAG #02',
    title: 'Aventura',
    description: 'Rafting, miradores volcánicos, cataratas y ascensos a crestas montañosas.',
    metric: '42 expediciones activas',
    icon: Mountain,
    variant: 'terracotta',
    photo: photos.volcano,
    preset: { category: 'nature', search: 'volcán' },
  },
  {
    id: 'TAG #03',
    title: 'Plan romántico',
    description: 'Atardeceres en el Pacífico, pozas termales privadas y refugios bajo el dosel.',
    metric: '19 refugios íntimos',
    icon: Heart,
    variant: 'coral',
    photo: photos.beach,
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
    photo: photos.sloth,
    preset: { accessibility: ['wheelchair'] },
  },
  {
    id: 'TAG #05',
    title: 'Plan con lluvia',
    description: 'Museos patrimoniales, talleres de cacao, café chorreado y gastronomía tradicional.',
    metric: '22 paradas acogedoras',
    icon: CloudRain,
    variant: 'sky',
    photo: photos.jade,
    preset: { category: 'culture' },
  },
  {
    id: 'TAG #06',
    title: 'Algo cerca',
    description: 'Escapadas de un solo día desde San José, Cartago y las faldas templadas de Heredia.',
    metric: '35 viajes cortos',
    icon: Navigation,
    variant: 'gold',
    photo: photos.national,
    preset: { province: 'san-jose' },
  },
]

const frequentQueries = [
  { label: 'Volcán Arenal', preset: { search: 'Arenal' }, photo: photos.volcano.src, sub: 'La Fortuna, Alajuela' },
  { label: 'Manuel Antonio', preset: { search: 'Manuel Antonio' }, photo: photos.beach.src, sub: 'Pacífico Central' },
  { label: 'Museo del Jade', preset: { search: 'Jade' }, photo: photos.jade.src, sub: 'San José Centro' },
  { label: 'Olla de carne', preset: { search: 'olla de carne' }, photo: '/media/olla-de-carne.jpg', sub: 'Gastronomía tica' },
]

const stampShowcaseTabs = [
  { id: 'todos', label: `Todos (${CUSTOM_STAMPS.length})` },
  ...STAMP_COLLECTIONS.map((col) => ({ id: col.slug, label: col.label })),
]

const aboutPillars = [
  {
    code: '01',
    title: 'Catálogo y mapa vivo',
    text: 'Parques nacionales, playas, museos, sodas y miradores en las 7 provincias y 84 cantones, con datos reales.',
    icon: Compass,
    tone: 'forest',
  },
  {
    code: '02',
    title: 'Accesibilidad Ley 7600',
    text: 'Indicamos rampas, senderos universales y accesos con evidencia real para planificar viajes inclusivos.',
    icon: Accessibility,
    tone: 'lagoon',
  },
  {
    code: '03',
    title: 'Agentes expertos en CR',
    text: 'Especialistas en naturaleza, agenda cultural y rutas con pronóstico del clima y costos oficiales.',
    icon: Sparkles,
    tone: 'terracotta',
  },
  {
    code: '04',
    title: 'Pasaporte y comunidad',
    text: 'Registrá tus visitas, desbloqueá sellos ilustrados a color y compartí postales de tus recorridos.',
    icon: Stamp,
    tone: 'gold',
  },
]

const howItWorksSteps = [
  {
    step: '01',
    title: 'Explorá',
    text: 'Filtrá destinos por provincia, estado de ánimo, clima o accesibilidad.',
  },
  {
    step: '02',
    title: 'Planificá',
    text: 'Consultá agentes y armá tu itinerario con distancias y presupuesto.',
  },
  {
    step: '03',
    title: 'Visitá',
    text: 'Registrá cada lugar en tu bitácora personal y subí tus fotos.',
  },
  {
    step: '04',
    title: 'Coleccioná',
    text: 'Ganás sellos oficiales por provincia, gastronomía y naturaleza.',
  },
]

const landingSources = [
  'OpenStreetMap',
  'SINAC · Ley 7600',
  'Open-Meteo',
  'RECOPE & Hacienda',
  'iNaturalist & GBIF',
  'Agenda MCJ',
]

export default function Landing({ onLogin, onOpenAuth, onOpenHelpLegal, onExplore, section, places = [], token = '' }) {
  const [quickSearch, setQuickSearch] = useState('')
  const [quickProvince, setQuickProvince] = useState('')
  const [stampFilter, setStampFilter] = useState('todos')
  const [stampLimit, setStampLimit] = useState(12)
  const [dailyPick] = useState(() => getDailyRecommendation())
  const rootRef = useRef(null)

  const filteredStamps =
    stampFilter === 'todos'
      ? CUSTOM_STAMPS
      : CUSTOM_STAMPS.filter((stamp) => stamp.collection === stampFilter)
  const visibleStamps = filteredStamps.slice(0, stampLimit)

  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [section])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const items = root.querySelectorAll('.reveal')
    if (typeof IntersectionObserver === 'undefined') {
      items.forEach((el) => el.classList.add('is-visible'))
      return undefined
    }
    const revealVisibleNow = () => {
      root.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight + 100) {
          el.classList.add('is-visible')
        }
      })
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight + 80) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0, rootMargin: '80px 0px 80px 0px' },
    )
    items.forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight + 100) {
        el.classList.add('is-visible')
      } else {
        observer.observe(el)
      }
    })
    let scrollRaf = 0
    const onScrollOrResize = () => {
      if (scrollRaf) return
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = 0
        revealVisibleNow()
      })
    }
    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize, { passive: true })
    return () => {
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf)
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
      observer.disconnect()
    }
  }, [])

  function openAccount(create) {
    if (onOpenAuth) {
      onOpenAuth(Boolean(create))
      return
    }
    document.getElementById('acceso')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function launchDiscovery(preset = {}) {
    if (onExplore) {
      onExplore(preset)
    } else {
      openAccount(true)
    }
  }

  function handleSurprise(event) {
    triggerDropletBurst(event, 'nature', { count: 18, radius: 66 })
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

  const heroSection = (
    <section id="portada-rutea" aria-label="Portada de RUTEA" className={`landing-hero ${onLogin ? 'landing-hero--public' : 'landing-hero--cover'}`}>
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
                    data-pointer-photo={item.photo}
                    data-pointer-title={item.label}
                    data-pointer-sub={item.sub}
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
                  <h2>{dailyPick.title}</h2>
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
          RESUMEN: ¿QUÉ ES RUTEA Y CÓMO FUNCIONA? (PARA VISITANTES SIN CUENTA)
          ===================================================================== */}
      <section id="sobre-rutea" className="notebook-page reveal">
        <div className="page-section-head">
          <div>
            <span className="craft-tag">Bitácora de Expedición · Conoce la plataforma</span>
            <h2>¿Qué es RUTEA y cómo funciona?</h2>
            <p>
              Una guía viva y gratuita de Costa Rica que une mapa interactivo, accesibilidad <strong>Ley 7600</strong>,
              agentes de viaje y un pasaporte digital coleccionable en un solo lugar.
            </p>
          </div>
          <div className="landing-about-metrics" aria-label="Resumen de RUTEA">
            <span className="landing-metric-chip">
              <strong>7</strong> provincias · <strong>84</strong> cantones
            </span>
            <span className="landing-metric-chip">
              <strong>535+</strong> destinos
            </span>
            <span className="landing-metric-chip">
              <strong>{CUSTOM_STAMPS.length}</strong> sellos
            </span>
          </div>
        </div>

        <div className="landing-about-pillars">
          {aboutPillars.map((pillar, index) => {
            const Icon = pillar.icon
            return (
              <article
                key={pillar.code}
                className={`landing-pillar-card landing-pillar--${pillar.tone} reveal reveal-delay-${index + 1}`}
              >
                <div className="landing-pillar-top">
                  <span className="landing-pillar-icon">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="landing-pillar-code">{pillar.code}</span>
                </div>
                <h3>{pillar.title}</h3>
                <p>{pillar.text}</p>
              </article>
            )
          })}
        </div>

        <div className="landing-how-box">
          <div className="landing-how-head">
            <span className="craft-tag">Paso a paso</span>
            <h3>Tu viaje en cuatro pasos</h3>
          </div>
          <ol className="landing-how-steps">
            {howItWorksSteps.map((item) => (
              <li key={item.step} className="landing-how-step">
                <span className="landing-how-num">{item.step}</span>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="landing-sources-bar" aria-label="Fuentes de información">
            <span className="landing-sources-label">
              <Database size={13} aria-hidden="true" /> Fuentes oficiales y abiertas:
            </span>
            <div className="landing-sources-chips">
              {landingSources.map((src) => (
                <span key={src} className="landing-source-chip">{src}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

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
                data-pointer-photo={mood.photo?.src}
                data-pointer-title={mood.title}
                data-pointer-sub={mood.metric}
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
          <button
            type="button"
            className="specimen-surprise reveal reveal-delay-3"
            data-pointer-photo={photos.ginger.src}
            data-pointer-title="Sorpréndeme"
            data-pointer-sub="Ruta secreta en Costa Rica"
            onClick={handleSurprise}
          >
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
      <Suspense fallback={null}>
        <LiveMapSection onExplore={launchDiscovery} places={places} token={token} />
      </Suspense>

      {/* =====================================================================
          PÁGINA 4 (P01): SELLOS DE TU BITÁCORA + CARRUSEL DINÁMICO
          ===================================================================== */}
      <section id="postales-rutea" className="notebook-page notebook-page-tinted reveal">
        <div className="page-section-head">
          <div>
            <span className="craft-tag">Pasaporte Digital · Sellos de Tinta Oficial</span>
            <h2>Sellos para coleccionar</h2>
            <p>
              Ganá sellos reales en tu pasaporte al visitar lugares, probar comida típica, hacer actividades
              culturales o naturales y acumular días de viaje por Costa Rica.
            </p>
          </div>
          <label className="stamps-collection-select-wrap">
            <span>Categoría:</span>
            <select
              aria-label="Filtrar sellos por categoría"
              value={stampFilter}
              onChange={(event) => {
                setStampFilter(event.target.value)
                setStampLimit(12)
              }}
            >
              {stampShowcaseTabs.map((tab) => (
                <option key={tab.id} value={tab.id}>{tab.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="stamps-album-grid">
          {visibleStamps.map((stamp, idx) => (
            <article key={stamp.id} className="stamp-card is-earned">
              <div className="stamp-visual-wrap">
                <PassportStamp
                  imageSrc={stamp.src}
                  title={stamp.title}
                  actionText={stamp.collectionLabel}
                  earned
                  tilt={idx % 2 === 0 ? -2.4 : 2.1}
                />
              </div>
              <div className="stamp-card-info">
                <span className="stamp-card-cat">{stamp.collectionLabel}</span>
                <h3>{stamp.title}</h3>
                <div className="stamp-card-actions">
                  <button
                    type="button"
                    className="stamp-action-btn stamp-action-btn--primary"
                    onClick={() => launchDiscovery(stamp.group === 'gastronomia' ? { category: 'restaurant' } : stamp.group === 'actividad' ? { category: 'nature' } : {})}
                  >
                    Explorar para conseguirlo
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {filteredStamps.length > stampLimit && (
          <div className="stamps-more-wrap">
            <button
              type="button"
              className="stamp-action-btn"
              onClick={() => setStampLimit((count) => count + 12)}
            >
              Ver más sellos ({filteredStamps.length - stampLimit} restantes)
            </button>
          </div>
        )}

        <div className="notebook-carousel-block">
          <Carousel />
        </div>
      </section>

      {/* =====================================================================
          PÁGINA 5 (P02): ACCESO A LA HOJA DEDICADA DE REGISTRO E INICIO DE SESIÓN
          ===================================================================== */}
      {onLogin && (
        <section id="acceso" className="notebook-page reveal">
          <div className="page-section-head">
            <div>
              <span className="craft-tag">Punto de Control · Aduana de Montaña</span>
              <h2>Crea o abre tu libreta RUTEA</h2>
              <p>Inicia sesión o regístrate en la hoja dedicada de pasaporte para desbloquear el catálogo, los agentes y tus viajes.</p>
            </div>
            <span className="handwriting-note">¡Pura Vida, explorador! Registra tu huella.</span>
          </div>

          <div className="auth-gate-card">
            <div>
              <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-display)', color: 'var(--rutea-night)' }}>
                Tu bitácora personal te espera en una hoja aparte
              </h3>
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--rutea-ink-muted)' }}>
                Accede con tu cuenta existente, crea una nueva cuenta o recupera tu acceso de forma segura bajo la Ley N.º 8968.
              </p>
            </div>
            <div className="auth-gate-actions">
              <button type="button" className="tn-btn tn-btn-primary" onClick={() => openAccount(false)}>
                Iniciar sesión
              </button>
              <button type="button" className="tn-btn tn-btn-secondary" onClick={() => openAccount(true)}>
                Crear cuenta nueva
              </button>
            </div>
          </div>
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
                  La portada, la galería de sellos y las páginas legales son públicas. Inicia sesión para usar el catálogo, el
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

  /* Vista pública (sin sesión): Smart Navbar + Hero inmersivo + Libreta física + Footer */
  return (
    <div className="landing" ref={rootRef}>
      <SmartNavbar
        activeKey=""
        ctaLabel="Empezar viaje"
        onBrandClick={() => document.getElementById('portada-rutea')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        onSelectPrimary={(key) => {
          if (key === 'explorar') document.getElementById('sensaciones-rutea')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          else if (key === 'mapa') document.getElementById('que-es-rutea')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          else if (key === 'pasaporte') document.getElementById('postales-rutea')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          else openAccount(false)
        }}
        onPlanTrip={() => openAccount(false)}
        secondaryItems={[
          { id: 'faq', label: 'Preguntas frecuentes' },
          { id: 'legal', label: 'Privacidad y términos (Ley 8968)' },
        ]}
        onSelectSecondary={(id) => {
          if (onOpenHelpLegal) {
            onOpenHelpLegal(id)
          } else {
            const targetId = id === 'legal' ? 'legal-rutea' : 'ayuda-rutea'
            document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        }}
      />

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
                <li><a href="#sobre-rutea">Qué es RUTEA</a></li>
                <li><a href="#sensaciones-rutea">Estados de ánimo</a></li>
                <li><a href="#postales-rutea">Sellos del pasaporte</a></li>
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
      aria-label="Hermosuras que guarda Costa Rica"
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

        {/* Panel blanco muy transparente con información de la imagen */}
        <figcaption className="carousel-info-bar" aria-live="polite">
          <div className="carousel-progress-track" aria-hidden="true">
            <span
              key={`${slide}-${paused ? 'paused' : 'playing'}`}
              className={`carousel-progress-fill ${paused ? 'is-paused' : ''}`}
            />
          </div>

          <div className="carousel-info-copy" key={photo.src}>
            <div className="carousel-meta-line">
              <span className="carousel-index-badge">
                {String(slide + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
              <strong>{photo.title}</strong>
            </div>
            <p className="carousel-description">
              {photo.caption} <span className="carousel-credit-sep">·</span> <PhotoCredit photo={photo} />
            </p>
          </div>
        </figcaption>
      </figure>
    </div>
  )
}
