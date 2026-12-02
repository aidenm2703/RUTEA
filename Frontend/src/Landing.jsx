import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Compass,
  Landmark,
  MapPin,
  Mountain,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trees,
  Utensils,
} from 'lucide-react'
import Account from './Account'
import { photos } from './media'
import logo from './assets/rutea-logo.svg'

const slides = Object.values(photos)

const moodTags = [
  {
    id: 'TAG #01',
    title: 'Quiero desconectarme',
    description: 'Bosques nubosos, senderos silenciosos, cataratas y contacto real con la naturaleza.',
    metric: 'Naturaleza y parques',
    icon: Trees,
    accent: 'moss',
    preset: { category: 'nature' },
  },
  {
    id: 'TAG #02',
    title: 'Aventura y volcanes',
    description: 'Miradores volcánicos, pozas, reservas biológicas y rutas por las 7 provincias.',
    metric: 'Explorar senderos',
    icon: Mountain,
    accent: 'terracotta',
    preset: { category: 'nature', search: 'volcán' },
  },
  {
    id: 'TAG #03',
    title: 'Cultura e historia',
    description: 'Museos, esferas del Diquís, arquitectura patrimonial y memoria viva costarricense.',
    metric: 'Sitios culturales',
    icon: Landmark,
    accent: 'lagoon',
    preset: { category: 'culture' },
  },
  {
    id: 'TAG #04',
    title: 'Sabores locales',
    description: 'Sodas tradicionales, olla de carne, cocina tica y opciones vegetarianas o veganas.',
    metric: 'Gastronomía',
    icon: Utensils,
    accent: 'earth',
    preset: { category: 'restaurant' },
  },
]

const frequentQueries = [
  { label: 'Volcán Arenal', preset: { search: 'Arenal' } },
  { label: 'Manuel Antonio', preset: { search: 'Manuel Antonio' } },
  { label: 'Museo del Jade', preset: { search: 'Jade' } },
  { label: 'Olla de carne', preset: { search: 'olla de carne' } },
]

export default function Landing({ onLogin, onExplore, section }) {
  const [register, setRegister] = useState(false)
  const [quickSearch, setQuickSearch] = useState('')
  const [quickProvince, setQuickProvince] = useState('')
  const rootRef = useRef(null)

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
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' },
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

  function handleQuickSearch(event) {
    event.preventDefault()
    launchDiscovery({
      ...(quickSearch.trim() ? { search: quickSearch.trim() } : {}),
      ...(quickProvince ? { province: quickProvince } : {}),
    })
  }

  return (
    <div className="landing" ref={rootRef}>
      {onLogin && (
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
              <a href="#sensaciones-rutea">Sensaciones</a>
              <a href="#que-es-rutea">Qué es RUTEA</a>
              <a href="#postales-rutea">Postales</a>
              <a href="#ayuda-rutea">Ayuda</a>
            </nav>
            <button className="landing-cta-header" onClick={() => openAccount(false)}>
              Iniciar sesión
            </button>
          </div>
        </header>
      )}

      {/* P01 HERO: Entrada de Bitácora con Glassmorphism orgánico y Postal */}
      <section id="portada-rutea" className="landing-hero">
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
                Descubre destinos por provincia y cantón, consulta agentes locales y guarda cada visita como un sello
                en tu pasaporte de Costa Rica.
              </p>

              {/* Dock de búsqueda / acción con Glassmorphism cálido */}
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
                    <span>{onExplore ? 'Explorar ruta' : 'Empezar bitácora'}</span>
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

            {/* Columna derecha: Postal de campo con washi tape y sello verificado */}
            <div className="hero-postcard-col">
              <article className="hero-postcard">
                <span className="washi-tape washi-tape-top" aria-hidden="true" />
                <span className="washi-tape washi-tape-bottom" aria-hidden="true" />
                <div className="hero-postcard-media">
                  <img src={photos.volcano.src} alt={photos.volcano.title} />
                  <div className="postcard-stamp glass-forest" aria-hidden="true">
                    <small>COSTA RICA · RUTEA</small>
                    <strong>LUGAR VERIFICADO</strong>
                    <span>10.4633° N, 84.7032° W</span>
                  </div>
                  <div className="postcard-weather glass-forest">
                    <Sun size={14} aria-hidden="true" />
                    <span>24°C · Brisa tropical</span>
                  </div>
                </div>
                <div className="hero-postcard-body">
                  <div className="postcard-location">
                    <MapPin size={13} aria-hidden="true" />
                    <span>La Fortuna, Alajuela · Parque Nacional</span>
                  </div>
                  <h3>{photos.volcano.title}</h3>
                  <div className="postcard-footer">
                    <span className="handwriting-note">&ldquo;Aquí comienza la próxima aventura.&rdquo;</span>
                    <span className="folio-code">Folio #CR-AR-01</span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>
        <PhotoCredit photo={photos.forest} />
      </section>

      <div className={onLogin ? 'shell landing-content' : 'landing-content'}>
        {/* Sección P01: ¿Qué te gustaría vivir hoy? (Tarjetas de sensaciones) */}
        <section id="sensaciones-rutea" className="landing-section reveal">
          <div className="section-intro">
            <span className="eyebrow">Inspiración intuitiva · Libreta de campo</span>
            <h2>¿Qué te gustaría vivir hoy?</h2>
            <p>Elige el ambiente de tu próximo recorrido y descubre destinos curados en todo el país.</p>
          </div>
          <div className="mood-grid">
            {moodTags.map((mood, index) => {
              const Icon = mood.icon
              return (
                <button
                  key={mood.id}
                  type="button"
                  className={`mood-card mood-${mood.accent} reveal reveal-delay-${index + 1}`}
                  onClick={() => launchDiscovery(mood.preset)}
                >
                  <div className="mood-card-top">
                    <span className="mood-icon">
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <span className="mood-tag">{mood.id}</span>
                  </div>
                  <div className="mood-card-body">
                    <h3>{mood.title}</h3>
                    <p>{mood.description}</p>
                  </div>
                  <div className="mood-card-foot">
                    <span>{mood.metric}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Sección P02: Acceso / Registro / Recuperación (solo cuando no hay sesión) */}
        {onLogin && (
          <section id="acceso" className="landing-section landing-access-wrap reveal">
            <div className="section-intro">
              <span className="eyebrow">Punto de control · Aduana de montaña</span>
              <h2>Entra o crea tu bitácora</h2>
              <p>Inicia sesión para desbloquear el catálogo, el glosario cultural, los 8 agentes y tu pasaporte digital.</p>
            </div>
            <Account register={register} setRegister={setRegister} onLogin={onLogin} />
          </section>
        )}

        {/* Sección: ¿Qué es RUTEA? */}
        <section id="que-es-rutea" className="landing-section landing-about reveal">
          <div className="section-intro">
            <span className="eyebrow">Guía y bitácora costarricense</span>
            <h2>¿Qué es RUTEA?</h2>
            <p>
              RUTEA reúne un catálogo turístico documentado de Costa Rica, un glosario cultural, agentes especializados y
              un pasaporte digital para conservar cada viaje.
            </p>
          </div>
          <div className="card-grid pillars-grid">
            <article className="panel pillar-card glass-ivory reveal reveal-delay-1">
              <div className="pillar-head">
                <span className="pillar-icon">
                  <Compass size={20} aria-hidden="true" />
                </span>
                <span className="folio-code">01 / CATÁLOGO</span>
              </div>
              <h3>Explora a tu manera</h3>
              <p>
                Busca por provincia o cantón. Combina filtros como accesibilidad, entrada gratuita, opciones vegetarianas
                o lugares pet friendly.
              </p>
              {onExplore && (
                <button type="button" onClick={() => onExplore()}>
                  Abrir catálogo <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}
            </article>
            <article className="panel pillar-card glass-ivory reveal reveal-delay-2">
              <div className="pillar-head">
                <span className="pillar-icon pillar-icon-lagoon">
                  <Sparkles size={20} aria-hidden="true" />
                </span>
                <span className="folio-code">02 / PLANIFICACIÓN</span>
              </div>
              <h3>Antes de salir</h3>
              <p>
                Consulta fuentes verificadas, horarios, menús, clima por cantón y tipo de cambio. Los agentes te ayudan a
                preparar cada detalle.
              </p>
            </article>
            <article className="panel pillar-card glass-ivory reveal reveal-delay-3">
              <div className="pillar-head">
                <span className="pillar-icon pillar-icon-earth">
                  <BookOpen size={20} aria-hidden="true" />
                </span>
                <span className="folio-code">03 / PASAPORTE</span>
              </div>
              <h3>Tu pasaporte digital</h3>
              <p>
                Registra los lugares visitados y visualiza tu progreso por cantón y provincia. Cada visita desbloquea
                sellos e insignias coleccionables.
              </p>
            </article>
          </div>
        </section>

        {/* Sección: Postales dinámicas */}
        <section id="postales-rutea" className="landing-section reveal">
          <div className="section-intro">
            <span className="eyebrow">Colección fotográfica</span>
            <h2>Cultura, flora y fauna de Costa Rica</h2>
          </div>
          <Carousel />
        </section>

        {/* Sección: Privacidad y Preguntas frecuentes */}
        <section id="ayuda-rutea" className="landing-section landing-help-grid reveal">
          <div>
            <div className="section-intro">
              <span className="eyebrow">Ayuda rápida</span>
              <h2>Preguntas frecuentes</h2>
            </div>
            <div className="landing-faq">
              <details>
                <summary>¿Necesito crear una cuenta?</summary>
                <p>
                  La portada, las postales y las páginas legales son públicas. Inicia sesión para usar el catálogo, el
                  glosario, los agentes y tu pasaporte digital.
                </p>
              </details>
              <details>
                <summary>¿Cómo registro una visita?</summary>
                <p>
                  Abre cualquier ficha en «Adónde ir», pulsa «Registrar visita» y guarda la fecha desde tu pasaporte para
                  recibir tu sello.
                </p>
              </details>
              <details>
                <summary>¿Qué hago si faltan horarios, precios o datos de acceso?</summary>
                <p>Revisa los enlaces oficiales de la ficha y confirma los detalles con el lugar antes de visitarlo.</p>
              </details>
            </div>
          </div>

          <aside className="panel glass-ivory legal-card" id="legal-rutea">
            <span className="pillar-icon pillar-icon-lagoon">
              <ShieldCheck size={20} aria-hidden="true" />
            </span>
            <h3>Privacidad y términos (Ley 8968)</h3>
            <p>
              Tu bitácora es privada. Puedes revisar nuestras políticas y gestionar o eliminar tu cuenta cuando quieras.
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
        </section>
      </div>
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
            <button type="button" aria-label={paused ? 'Reanudar carrusel' : 'Pausar carrusel'} onClick={() => setPaused((p) => !p)}>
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
