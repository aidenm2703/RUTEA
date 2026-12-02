import { useEffect, useRef, useState } from 'react'
import {
  Accessibility,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CloudRain,
  Compass,
  Expand,
  Flame,
  Heart,
  Leaf,
  MapPin,
  Mountain,
  Navigation,
  Pause,
  Play,
  Route,
  ShieldCheck,
  Sparkles,
  Sun,
  Trees,
  Wind,
} from 'lucide-react'
import Account from './Account'
import { photos } from './media'
import logo from './assets/rutea-logo.svg'

const slides = Object.values(photos)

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

const mapRoutes = [
  {
    id: 'volcanica',
    label: 'Ruta Volcánica',
    activeText: 'Volcán Arenal ➔ Monteverde ➔ Manuel Antonio',
    roadStatus: 'Carretera 142 despejada · Pavimento 92%',
    inspectorTitle: 'Paso Laguna de Arenal',
    inspectorSub: 'Desnivel +680m · Curvas de montaña',
    driveBadge: '4x2 Recomendado',
    visibility: '8.5 km',
    rain: 'Baja 12%',
    fuel: 'La Fortuna',
    preset: { province: 'alajuela' },
    points: [
      { name: 'Río Celeste', meta: '(10.71°N)', x: '16%', y: '14%', tone: 'lagoon' },
      { name: 'Volcán Arenal', meta: '1,633 m.s.n.m.', x: '34%', y: '34%', active: true },
      { name: 'Monteverde', meta: 'Bosque Nuboso · 1,440m', x: '48%', y: '60%', tone: 'moss' },
      { name: 'Manuel Antonio', meta: 'Pacífico Central', x: '62%', y: '80%', tone: 'lagoon' },
    ],
  },
  {
    id: 'caribe',
    label: 'Caribe Sur & Cacao',
    activeText: 'Tortuguero ➔ Cahuita ➔ Puerto Viejo',
    roadStatus: 'Ruta 32 y 36 transitables · Clima cálido',
    inspectorTitle: 'Corredor Fluvial Tortuguero',
    inspectorSub: 'Acceso fluvial · Canales y manglar',
    driveBadge: 'Lancha / 4x2',
    visibility: '10 km',
    rain: 'Brisa 28%',
    fuel: 'Limón Centro',
    preset: { province: 'limon' },
    points: [
      { name: 'Tortuguero', meta: 'Canales · Caribe Norte', x: '22%', y: '18%', active: true },
      { name: 'Cahuita', meta: 'Arrecife coralino', x: '46%', y: '48%', tone: 'lagoon' },
      { name: 'Puerto Viejo', meta: 'Cultura afrocaribeña', x: '60%', y: '74%', tone: 'moss' },
    ],
  },
  {
    id: 'pacifico',
    label: 'Pacífico & Osa',
    activeText: 'Dominical ➔ Uvita ➔ Sitio Finca 6 (Osa)',
    roadStatus: 'Costanera Sur fluida · Vista al mar',
    inspectorTitle: 'Valle del Diquís y Osa',
    inspectorSub: 'Patrimonio UNESCO · Selva costera',
    driveBadge: '4x2 / 4x4 Osa',
    visibility: '12 km',
    rain: 'Baja 15%',
    fuel: 'Palmar Norte',
    preset: { province: 'puntarenas' },
    points: [
      { name: 'Manuel Antonio', meta: 'Playas Gemelas', x: '20%', y: '22%', tone: 'lagoon' },
      { name: 'Finca 6 · Diquís', meta: 'Esferas precolombinas', x: '44%', y: '50%', active: true },
      { name: 'Península de Osa', meta: 'Biodiversidad 2.5%', x: '60%', y: '78%', tone: 'moss' },
    ],
  },
  {
    id: 'nubosos',
    label: 'Bosques Nubosos',
    activeText: 'Barva ➔ Braulio Carrillo ➔ Cartago',
    roadStatus: 'Neblina matutina en altura · Abrigo sugerido',
    inspectorTitle: 'Cordillera Volcánica Central',
    inspectorSub: 'Senderos de altura · Avistamiento de quetzal',
    driveBadge: '4x2 Recomendado',
    visibility: '6.2 km',
    rain: 'Neblina 35%',
    fuel: 'Heredia / Cartago',
    preset: { province: 'heredia' },
    points: [
      { name: 'Volcán Barva', meta: '2,906 m.s.n.m.', x: '26%', y: '22%', active: true },
      { name: 'Museo Nacional', meta: 'San José · Cultura', x: '46%', y: '52%', tone: 'moss' },
      { name: 'Valle de Orosi', meta: 'Miradores y café', x: '60%', y: '76%', tone: 'lagoon' },
    ],
  },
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

export default function Landing({ onLogin, onExplore, section }) {
  const [register, setRegister] = useState(false)
  const [quickSearch, setQuickSearch] = useState('')
  const [quickProvince, setQuickProvince] = useState('')
  const [activeRouteId, setActiveRouteId] = useState('volcanica')
  const [postcardFilter, setPostcardFilter] = useState('todos')
  const [savedPostcards, setSavedPostcards] = useState(() => new Set())
  const rootRef = useRef(null)

  const activeRoute = mapRoutes.find((route) => route.id === activeRouteId) ?? mapRoutes[0]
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

  const notebookBody = (
    <>
      {/* =====================================================================
          PÁGINA 1 (P01): ENTRADA DE BITÁCORA EN PAPEL CÁLIDO + POSTAL PEGADA
          ===================================================================== */}
      <section id="portada-rutea" className="notebook-page notebook-hero-page">
        <div className="rubber-stamp-float rubber-stamp-corridor" aria-hidden="true">
          <div className="rubber-stamp-circle">
            <small>CORREDOR</small>
            <Wind size={18} />
            <span>BIOLÓGICO</span>
          </div>
          <div className="stamp-wave-lines">
            <span />
            <span />
            <span />
          </div>
        </div>

        <div className="notebook-telemetry-bar">
          <div className="notebook-telemetry-left">
            <span className="craft-tag">
              <Bookmark size={13} aria-hidden="true" />
              ENTRADA DE BITÁCORA Nº 001 · COSTA RICA
            </span>
            <span className="handwriting-note handwriting-tilted">— &ldquo;Conociendo lo nuestro&rdquo;</span>
          </div>
          <div className="notebook-telemetry-right">
            <span className="coord-readout">
              <span className="live-dot" aria-hidden="true" />
              Coord: 9°44&apos;51&quot; N, 84°14&apos;02&quot; O
            </span>
            <span className="edition-chip">Edición 2026</span>
          </div>
        </div>

        <div className="notebook-hero-grid">
          <div className="notebook-hero-copy">
            <div className="eyebrow-lined">
              <span className="eyebrow-rule" aria-hidden="true" />
              <span className="eyebrow">Bitácora viva de exploración</span>
            </div>
            <h1>
              Tu próxima historia <span className="wavy-underline">empieza aquí</span>.
            </h1>
            <p className="notebook-hero-lead">
              Descubre lugares, guarda tus favoritos y arma una ruta a tu ritmo por los senderos, volcanes y costas de
              Costa Rica.
            </p>

            {/* Formulario Ticket Ledger con agujero de papel + Glassmorphism cálido */}
            <form className="ticket-ledger glass-ivory" onSubmit={handleQuickSearch}>
              <span className="paper-pin-hole" aria-hidden="true">
                <span />
              </span>
              <div className="ticket-ledger-row">
                <label className="ticket-input-wrap">
                  <Compass size={19} aria-hidden="true" />
                  <input
                    aria-label="Buscar sendero, volcán, poza o pueblo"
                    placeholder="Buscar sendero, volcán, poza o pueblo..."
                    value={quickSearch}
                    onChange={(event) => setQuickSearch(event.target.value)}
                  />
                </label>
                <label className="ticket-select-wrap">
                  <MapPin size={17} aria-hidden="true" />
                  <select
                    aria-label="Provincias"
                    value={quickProvince}
                    onChange={(event) => setQuickProvince(event.target.value)}
                  >
                    <option value="">Provincias (Todas)</option>
                    <option value="alajuela">Alajuela</option>
                    <option value="puntarenas">Puntarenas</option>
                    <option value="guanacaste">Guanacaste</option>
                    <option value="cartago">Cartago</option>
                    <option value="heredia">Heredia</option>
                    <option value="limon">Limón</option>
                    <option value="san-jose">San José</option>
                  </select>
                </label>
                <button type="submit" className="ticket-submit-btn">
                  <span>{onExplore ? 'Registrar en ruta' : 'Empezar bitácora'}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>

              <div className="ticket-frequent-row">
                <span className="ticket-frequent-label">Frecuentes:</span>
                {frequentQueries.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="paper-pill"
                    onClick={() => launchDiscovery(item.preset)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </form>

            <p className="handwriting-quote">
              &ldquo;Pura vida: el camino se hace al andar con respeto por la montaña.&rdquo;
            </p>
          </div>

          {/* Postal física pegada con Washi Tape en el lado derecho de la hoja */}
          <div className="notebook-hero-photo">
            <article className="taped-postcard">
              <span className="washi-tape washi-tape-top" aria-hidden="true" />
              <span className="washi-tape washi-tape-bottom" aria-hidden="true" />
              <div className="taped-postcard-media">
                <img src={photos.volcano.src} alt={photos.volcano.title} fetchPriority="high" />
                <div className="verified-stamp glass-forest" aria-hidden="true">
                  <small>COSTA RICA · SINAC</small>
                  <strong>LUGAR VERIFICADO</strong>
                  <span>10.4633° N, 84.7032° W</span>
                </div>
                <div className="weather-chip glass-forest">
                  <Sun size={14} aria-hidden="true" />
                  <span>24°C Despejado</span>
                </div>
              </div>
              <div className="taped-postcard-meta">
                <div>
                  <div className="postcard-location">
                    <MapPin size={13} aria-hidden="true" />
                    <span>La Fortuna, Alajuela · Parque Nacional</span>
                  </div>
                  <h3>Volcán Arenal &amp; Heliconias</h3>
                </div>
                <button
                  type="button"
                  className="postcard-bookmark-btn"
                  aria-label="Explorar Volcán Arenal"
                  onClick={() => launchDiscovery({ search: 'Arenal' })}
                >
                  <Bookmark size={18} />
                </button>
              </div>
              <div className="taped-postcard-foot">
                <span className="handwriting-note">&ldquo;Aquí comienza la próxima aventura.&rdquo;</span>
                <span className="folio-code">Folio #CR-AR-01</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          PÁGINA 2 (P01): ¿QUÉ TE GUSTARÍA VIVIR HOY? (7 TARJETAS DE CAMPO)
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
          PÁGINA 3 (P01): MAPA PLEGADO DE PAPEL ARENA E INSPECTOR DE TRAMO
          ===================================================================== */}
      <section id="que-es-rutea" className="notebook-page reveal">
        <div className="page-section-head">
          <div>
            <span className="craft-tag">Cartografía Viva &amp; Telemetría</span>
            <h2>Explora Costa Rica a tu manera</h2>
            <p>Conexiones terrestres, regiones y condiciones de ruta por las 7 provincias.</p>
          </div>

          <div className="route-switcher" role="tablist" aria-label="Rutas sugeridas">
            {mapRoutes.map((route) => (
              <button
                key={route.id}
                type="button"
                role="tab"
                aria-selected={route.id === activeRoute.id}
                className={route.id === activeRoute.id ? 'is-active' : ''}
                onClick={() => setActiveRouteId(route.id)}
              >
                {route.label}
              </button>
            ))}
          </div>
        </div>

        <div className="folded-map-canvas" key={activeRoute.id}>
          <div className="map-fold-creases" aria-hidden="true">
            <span className="fold-v1" />
            <span className="fold-v2" />
            <span className="fold-h1" />
          </div>

          <svg className="map-topo-svg" viewBox="0 0 1100 440" preserveAspectRatio="none" aria-hidden="true">
            <path d="M-40,95 Q200,35 450,140 T880,85 T1140,170" fill="none" stroke="#173F4A" strokeOpacity="0.2" strokeWidth="1.2" />
            <path d="M-20,210 Q240,130 510,245 T930,185 T1140,265" fill="none" stroke="#173F4A" strokeOpacity="0.18" strokeWidth="1.2" />
            <path d="M0,330 Q290,250 580,355 T980,295 T1140,365" fill="none" stroke="#173F4A" strokeOpacity="0.15" strokeWidth="1.2" />
            <path d="M210,80 Q320,130 410,175 T575,275 T725,355" fill="none" stroke="#2F6F7E" strokeDasharray="6 6" strokeWidth="3" />
          </svg>

          <div className="map-top-pills">
            <div className="map-pill glass-ivory">
              <Route size={15} aria-hidden="true" />
              <strong>Ruta Activa: {activeRoute.activeText}</strong>
            </div>
            <div className="map-pill map-pill-status glass-ivory">
              <span className="live-dot" aria-hidden="true" />
              <span>{activeRoute.roadStatus}</span>
            </div>
          </div>

          <div className="map-waypoints-stage">
            {activeRoute.points.map((point) => (
              <button
                key={point.name}
                type="button"
                className={`map-pin ${point.active ? 'map-pin-active' : `map-pin-${point.tone ?? 'lagoon'}`}`}
                style={{ left: point.x, top: point.y }}
                onClick={() => launchDiscovery(activeRoute.preset)}
              >
                <span className="map-pin-dot" aria-hidden="true" />
                <span>
                  <strong>{point.name}</strong>
                  <small>{point.meta}</small>
                </span>
              </button>
            ))}

            {/* Tarjeta flotante Glassmorphism: Inspector de Tramo */}
            <aside className="map-inspector glass-ivory">
              <div className="inspector-head">
                <span className="inspector-label">Inspector de Tramo</span>
                <span className="edition-chip">{activeRoute.driveBadge}</span>
              </div>
              <div className="inspector-title">
                <span className="inspector-icon">
                  <Mountain size={18} aria-hidden="true" />
                </span>
                <div>
                  <h4>{activeRoute.inspectorTitle}</h4>
                  <p>{activeRoute.inspectorSub}</p>
                </div>
              </div>
              <div className="inspector-stats">
                <div>
                  <small>Visibilidad</small>
                  <strong>{activeRoute.visibility}</strong>
                </div>
                <div>
                  <small>Clima</small>
                  <strong className="is-lagoon">{activeRoute.rain}</strong>
                </div>
                <div>
                  <small>Base</small>
                  <strong>{activeRoute.fuel}</strong>
                </div>
              </div>
            </aside>
          </div>

          <div className="map-bottom-bar glass-ivory">
            <div className="map-legend">
              <span><i className="legend-lagoon" />Senderos Principales</span>
              <span><i className="legend-forest" />Áreas Silvestres Protegidas</span>
              <span><i className="legend-earth" />Pasos Costeros</span>
            </div>
            <button type="button" className="map-open-btn" onClick={() => launchDiscovery(activeRoute.preset)}>
              <Expand size={15} aria-hidden="true" />
              <span>{onExplore ? 'Explorar esta región' : 'Abrir catálogo completo'}</span>
            </button>
          </div>
        </div>
      </section>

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
              <h2>Entra o crea tu libreta RUTEA</h2>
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
        {notebookBody}
      </div>
    )
  }

  /* Vista pública (sin sesión): Header Deep Forest + Mesa Night Teal + Libreta física + Footer */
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
            Entrar a mi bitácora
          </button>
        </div>
      </header>

      <div className="journal-desk">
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
    }, 6500)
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
      <figure key={photo.src} className="carousel-stage">
        <img src={photo.src} alt={photo.title} loading="lazy" />
        <figcaption className="glass-forest" aria-live="polite">
          <div>
            <span className="carousel-index-badge">
              Postal {String(slide + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            </span>
            <strong>{photo.title}</strong>
            <PhotoCredit photo={photo} />
          </div>
          <div className="carousel-controls">
            <button
              type="button"
              aria-label={paused ? 'Reanudar carrusel' : 'Pausar carrusel'}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
            <button type="button" aria-label="Foto anterior" onClick={() => step(-1)}>
              <ArrowLeft size={18} />
            </button>
            <button type="button" aria-label="Foto siguiente" onClick={() => step(1)}>
              <ArrowRight size={18} />
            </button>
          </div>
        </figcaption>
      </figure>
      <div className="carousel-dots" role="tablist" aria-label="Elegir postal">
        {slides.map((item, index) => (
          <button
            key={item.title}
            type="button"
            role="tab"
            aria-selected={index === slide}
            aria-label={`Ver ${item.title}`}
            className={index === slide ? 'is-active' : ''}
            onClick={() => setSlide(index)}
          />
        ))}
      </div>
    </div>
  )
}
