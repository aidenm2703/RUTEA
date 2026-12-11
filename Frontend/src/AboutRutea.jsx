import { useEffect, useState } from 'react'
import {
  Accessibility,
  ArrowRight,
  BookOpen,
  Compass,
  Database,
  Leaf,
  LockKeyhole,
  MapPin,
  Navigation,
  ShieldCheck,
  Sparkles,
  Stamp,
  Users,
} from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'
import { CUSTOM_STAMPS } from './data/sellosManifest'
import { RecommendationReason } from './PlaceReviews'
import { Carousel } from './Landing'
import { triggerDropletBurst } from './utils/burst'

const PILLARS = [
  {
    id: 'territorio',
    eyebrow: '01 · Cartografía verificable',
    title: 'Mapa vivo de las 7 provincias',
    description:
      'Catálogo editorial unido a OpenStreetMap, MapTiler y Wikidata para recorrer los 84 cantones sin datos inventados.',
    image: photos.forest.src,
    imageAlt: photos.forest.title,
    icon: MapPin,
    tone: 'forest',
    cta: 'Abrir Adónde ir',
    action: { view: 'explorar' },
  },
  {
    id: 'accesibilidad',
    eyebrow: '02 · Ley 7600',
    title: 'Accesibilidad con honestidad total',
    description:
      'Solo confirmamos rampas, baños o accesos con evidencia real; cuando falta información, se indica honestamente.',
    image: photos.national.src,
    imageAlt: photos.national.title,
    icon: Accessibility,
    tone: 'lagoon',
    cta: 'Ver lugares accesibles',
    action: { view: 'explorar', preset: { accessibleOnly: true } },
  },
  {
    id: 'ia',
    eyebrow: '03 · IA especializada',
    title: 'Agentes expertos en Costa Rica',
    description:
      'El Orquestador activa solo al especialista necesario (Explorador, Eventos o Planificador) con fuentes citadas.',
    image: photos.sloth.src,
    imageAlt: photos.sloth.title,
    icon: Sparkles,
    tone: 'terracotta',
    cta: 'Conocer a los agentes',
    action: { view: 'explorar' },
  },
  {
    id: 'pasaporte',
    eyebrow: '04 · Bitácora y sellos',
    title: 'Pasaporte digital coleccionable',
    description:
      'Registrá visitas, subí tus postales instantáneas y desbloqueá sellos ilustrados a color por todo el país.',
    image: photos.beach.src,
    imageAlt: photos.beach.title,
    icon: Stamp,
    tone: 'earth',
    cta: 'Ver mis sellos',
    action: { view: 'postales' },
  },
]

const FEATURED_STAMPS = CUSTOM_STAMPS.slice(0, 6)

const AGENT_TEAMS = [
  {
    name: 'Agente Explorador',
    tag: 'Naturaleza y patrimonio',
    apis: 'OpenTripMap · Wikidata · iNaturalist · GBIF · eBird',
    summary: 'Parques nacionales, museos, aves y biodiversidad verificada.',
    image: photos.ginger.src,
  },
  {
    name: 'Agente Eventos',
    tag: 'Agenda cultural y gratuita',
    apis: 'Agenda MCJ · Ticketmaster · Catálogo local',
    summary: 'Conciertos, ferias, exposiciones y actividades familiares.',
    image: photos.jade.src,
  },
  {
    name: 'Agente Planificador',
    tag: 'Rutas, clima y costos',
    apis: 'OpenRouteService · Open-Meteo · Hacienda · RECOPE',
    summary: 'Itinerarios por días con precios oficiales y pronóstico en vivo.',
    image: photos.sphere.src,
  },
]

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Explorá el mapa vivo',
    text: 'Filtrá por provincia, cantón, clima actual o accesibilidad Ley 7600.',
  },
  {
    step: '02',
    title: 'Consultá a los agentes',
    text: 'Obtené recomendaciones claras, rutas y consejos sin datos inventados.',
  },
  {
    step: '03',
    title: 'Armá tu viaje real',
    text: 'Calculá distancias, combustible RECOPE, clima y presupuesto.',
  },
  {
    step: '04',
    title: 'Sellá tu pasaporte',
    text: 'Coleccioná sellos a color y guardá tus postales instantáneas.',
  },
]

const DATA_CHIPS = [
  'Ministerio de Hacienda',
  'RECOPE',
  'Agenda MCJ',
  'SINAC · Ley 7600',
  'iNaturalist',
  'GBIF & eBird',
  'Open-Meteo',
  'OpenStreetMap & MapTiler',
  'Wikidata & Commons',
]

export default function AboutRutea({
  token,
  placesCount = 0,
  provincesCount = 7,
  cantonsCount = 84,
  recommendedPlaces = [],
  onNavigate,
  onStartExhibition,
}) {
  const [apiSummary, setApiSummary] = useState(null)

  useEffect(() => {
    if (!token) return undefined
    const controller = new AbortController()
    api('explore/status', { token, signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted || !data?.apis) return
        const entries = Object.values(data.apis)
        const active = entries.filter((item) => item.configured).length
        setApiSummary({ active, total: entries.length })
      })
      .catch(() => {})
    return () => controller.abort()
  }, [token])

  return (
    <div className="about-rutea">
      {/* 1. Hero Visual Panorámico con Fotografía de Costa Rica + Postales */}
      <header className="about-hero-visual">
        <img src={photos.volcano.src} alt={photos.volcano.title} className="about-hero-bg" />
        <div className="about-hero-scrim" aria-hidden="true" />

        <div className="about-hero-inner">
          <div className="about-hero-copy">
            <span className="about-hero-kicker">
              <BookOpen size={14} aria-hidden="true" /> Bitácora de Expedición · Costa Rica 2026
            </span>
            <h1>Qué es RUTEA</h1>
            <p className="about-hero-handwriting">
              &ldquo;Una guía viva, visual y accesible para conocer Costa Rica con respeto.&rdquo;
            </p>
            <p className="about-hero-lead">
              Unimos mapa vivo, fuentes oficiales en tiempo real, accesibilidad <strong>Ley 7600</strong>, agentes
              inteligentes y un <strong>pasaporte digital de sellos</strong> para planificar y recordar cada viaje.
            </p>
            <div className="about-hero-actions">
              <button type="button" className="about-btn-primary" onClick={(event) => {
                triggerDropletBurst(event, 'nature', { count: 14, radius: 52 })
                onNavigate('explorar')
              }}>
                <Compass size={16} aria-hidden="true" /> Explorar Adónde ir
              </button>
              <button type="button" className="about-btn-light" onClick={(event) => {
                triggerDropletBurst(event, 'stamp', { count: 14, radius: 52 })
                onStartExhibition()
              }}>
                <Navigation size={16} aria-hidden="true" /> Recorrido guiado
              </button>
              <button type="button" className="about-btn-glass" onClick={(event) => {
                triggerDropletBurst(event, 'stamp', { count: 12, radius: 46 })
                onNavigate('pasaporte')
              }}>
                <Stamp size={16} aria-hidden="true" /> Mi pasaporte
              </button>
            </div>
          </div>

          {/* Collage Polaroid flotante */}
          <div className="about-hero-polaroids" aria-hidden="true">
            <figure className="about-polaroid is-top">
              <img src={photos.beach.src} alt="" />
              <figcaption>Manuel Antonio</figcaption>
            </figure>
            <figure className="about-polaroid is-bottom">
              <img src={photos.sloth.src} alt="" />
              <figcaption>Fauna silvestre</figcaption>
            </figure>
          </div>
        </div>

        {/* Barra de indicadores reales */}
        <div className="about-hero-metrics" aria-label="Indicadores de la plataforma">
          <div className="about-metric-pill">
            <strong>{placesCount || '60+'}</strong>
            <span>Destinos</span>
          </div>
          <div className="about-metric-pill">
            <strong>{provincesCount} · {cantonsCount}</strong>
            <span>Provincias y cantones</span>
          </div>
          <div className="about-metric-pill">
            <strong>{CUSTOM_STAMPS.length}</strong>
            <span>Sellos ilustrados</span>
          </div>
          <div className="about-metric-pill">
            <strong>{apiSummary ? `${apiSummary.active}/${apiSummary.total}` : '20'}</strong>
            <span>Fuentes en vivo</span>
          </div>
        </div>
      </header>

      {/* 2. Los 4 Pilares con Fotografía Real */}
      <section className="about-section" aria-labelledby="about-pillars-title">
        <div className="about-section-head">
          <span className="about-eyebrow">Experiencia RUTEA</span>
          <h2 id="about-pillars-title">Cuatro pilares para explorar Costa Rica</h2>
        </div>

        <div className="about-pillars-grid">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon
            return (
              <article key={pillar.id} className={`about-pillar-card about-pillar--${pillar.tone}`}>
                <div className="about-pillar-media">
                  <img src={pillar.image} alt={pillar.imageAlt} loading="lazy" />
                  <span className="about-pillar-badge">
                    <Icon size={14} aria-hidden="true" /> {pillar.eyebrow}
                  </span>
                </div>
                <div className="about-pillar-body">
                  <h3>{pillar.title}</h3>
                  <p>{pillar.description}</p>
                  <button
                    type="button"
                    className="about-pillar-link"
                    onClick={() => onNavigate(pillar.action.view, pillar.action.preset)}
                  >
                    {pillar.cta} <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* 3. Vitrina Visual de Sellos Coleccionables */}
      <section className="about-stamps-band" aria-labelledby="about-stamps-title">
        <div className="about-stamps-head">
          <div>
            <span className="about-eyebrow">Pasaporte digital ilustrado</span>
            <h2 id="about-stamps-title">Coleccioná sellos reales en cada destino</h2>
            <p>Todos inician en gris con candado y cobran color en tu pasaporte cuando completás cada visita o reto.</p>
          </div>
          <button type="button" className="about-btn-primary" onClick={() => onNavigate('postales')}>
            <Stamp size={15} aria-hidden="true" /> Ver los {CUSTOM_STAMPS.length} sellos
          </button>
        </div>

        <div className="about-stamps-strip">
          {FEATURED_STAMPS.map((stamp, idx) => (
            <button
              key={stamp.id}
              type="button"
              className="about-stamp-preview"
              style={{ '--tilt': `${idx % 2 === 0 ? -3 : 3}deg` }}
              onClick={() => onNavigate('postales')}
            >
              <img src={stamp.src} alt={`Sello ${stamp.title}`} loading="lazy" />
              <span>{stamp.title}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Flujo del Viajero en 4 Pasos */}
      <section className="about-section" aria-labelledby="about-flow-title">
        <div className="about-section-head">
          <span className="about-eyebrow">Cómo funciona</span>
          <h2 id="about-flow-title">Tu bitácora en cuatro pasos</h2>
        </div>
        <ol className="about-steps-grid">
          {WORKFLOW_STEPS.map((item) => (
            <li key={item.step} className="about-step-card">
              <span className="about-step-num">{item.step}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 5. Especialistas IA con Tarjetas Visuales */}
      <section className="about-section" aria-labelledby="about-agents-title">
        <div className="about-section-head">
          <span className="about-eyebrow">Inteligencia artificial distribuida</span>
          <h2 id="about-agents-title">Tres especialistas + ocho agentes conectados</h2>
        </div>

        <div className="about-agents-grid">
          {AGENT_TEAMS.map((team) => (
            <article key={team.name} className="about-agent-card about-agent-card--visual">
              <div className="about-agent-thumb">
                <img src={team.image} alt={team.name} loading="lazy" />
                <span className="about-agent-tag">{team.tag}</span>
              </div>
              <div className="about-agent-body">
                <h3>{team.name}</h3>
                <p>{team.summary}</p>
                <div className="about-agent-apis">
                  <Database size={13} aria-hidden="true" />
                  <span>{team.apis}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 6. Fuentes Oficiales + Privacidad & Compromiso Ético */}
      <section className="about-split-info">
        <article className="about-info-box">
          <h3><Leaf size={18} aria-hidden="true" /> Fuentes oficiales y ciencia abierta</h3>
          <p className="about-info-sub">Datos verificables y actualizados para Costa Rica:</p>
          <div className="about-source-chips">
            {DATA_CHIPS.map((item) => (
              <span key={item} className="about-source-chip">{item}</span>
            ))}
          </div>
        </article>

        <article className="about-info-box about-info-box--ethics">
          <h3><LockKeyhole size={18} aria-hidden="true" /> Privacidad y compromiso ético</h3>
          <ul className="about-ethics-list">
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span><strong>Ley 8968:</strong> tu pasaporte es privado por defecto y podés borrar tu cuenta cuando querás.</span>
            </li>
            <li>
              <Accessibility size={16} aria-hidden="true" />
              <span><strong>Ley 7600:</strong> diferenciamos siempre evidencia verificada de información desconocida.</span>
            </li>
            <li>
              <Users size={16} aria-hidden="true" />
              <span><strong>Comunidad cuidada:</strong> fotos públicas, reseñas y correcciones pasan por moderación humana.</span>
            </li>
          </ul>
          <div className="about-legal-links">
            <a href="/privacidad.html">Privacidad</a>
            <a href="/terminos.html">Términos</a>
            <button type="button" className="about-inline-btn" onClick={() => onNavigate('comunidad')}>
              Comunidad →
            </button>
          </div>
        </article>
      </section>

      {/* 7. Exposición guiada + Recomendado */}
      <section className="about-preserved-row">
        <article className="about-exhibit-card">
          <div>
            <span className="about-eyebrow">Demostración interactiva</span>
            <h2>Recorre RUTEA en la exposición</h2>
            <p>Probá el mapa, consultá un agente y mirá cómo evoluciona tu pasaporte digital.</p>
          </div>
          <button type="button" className="about-btn-primary" onClick={onStartExhibition}>
            Iniciar recorrido guiado
          </button>
        </article>

        <article className="about-recs-card" aria-label="Recomendado por RUTEA">
          <h2>Recomendado por RUTEA</h2>
          {recommendedPlaces.length === 0 ? (
            <p>Registrá tus primeras visitas y reseñas para impulsar los destinos favoritos de la comunidad.</p>
          ) : (
            <div className="about-recs-list">
              {recommendedPlaces.map((place) => (
                <div key={place.slug} className="about-rec-item">
                  <div>
                    <h3>{place.name}</h3>
                    <RecommendationReason place={place} />
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => onNavigate('explorar', { search: place.name })}
                  >
                    Ver ficha
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* 8. Galería de Hermosuras de Costa Rica */}
      <section className="about-section" aria-label="Hermosuras que guarda Costa Rica">
        <div className="about-section-head">
          <span className="about-eyebrow">Tesoro vivo de nuestra tierra</span>
          <h2>Hermosuras que guarda Costa Rica</h2>
        </div>
        <Carousel />
      </section>
    </div>
  )
}
