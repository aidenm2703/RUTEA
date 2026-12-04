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
import { RecommendationReason } from './PlaceReviews'
import { Carousel } from './Landing'
import { triggerDropletBurst } from './utils/burst'

const PILLARS = [
  {
    id: 'territorio',
    eyebrow: '01 · Cartografía verificable',
    title: 'Descubrí Costa Rica sin inventar datos',
    description:
      'Combinamos un catálogo editorial revisado con OpenStreetMap, MapTiler, OpenTripMap y Wikidata para explorar las 7 provincias y sus 84 cantones sobre un mapa interactivo en vivo.',
    icon: MapPin,
    tone: 'forest',
    cta: 'Abrir Adónde ir',
    action: { view: 'explorar' },
  },
  {
    id: 'accesibilidad',
    eyebrow: '02 · Regla Dorada · Ley 7600',
    title: 'Turismo accesible con honestidad total',
    description:
      'Nunca suponemos rampas, baños adaptados, parqueos ni fotos. Cada condición se marca como Confirmada solo si existe evidencia verificable; de lo contrario, se declara como Desconocida.',
    icon: Accessibility,
    tone: 'lagoon',
    cta: 'Ver lugares accesibles',
    action: { view: 'explorar', preset: { accessibleOnly: true } },
  },
  {
    id: 'ia',
    eyebrow: '03 · IA distribuida',
    title: 'Orquestador, 3 especialistas y 8 agentes',
    description:
      'El Orquestador analiza tu consulta y activa únicamente al especialista necesario (Explorador, Eventos o Planificador), conectado a los 8 agentes registrados con auditoría de consumo.',
    icon: Sparkles,
    tone: 'terracotta',
    cta: 'Consultar agentes',
    action: { view: 'agentes' },
  },
  {
    id: 'pasaporte',
    eyebrow: '04 · Bitácora viva y viajes',
    title: 'Sellos reales, rutas y costos claros',
    description:
      'Ganás sellos de tinta por lugares visitados, comida típica, actividades y días de viaje. Planificá rutas con precios oficiales RECOPE, tipo de cambio Hacienda y clima Open-Meteo.',
    icon: Stamp,
    tone: 'earth',
    cta: 'Ver mis sellos',
    action: { view: 'postales' },
  },
]

const AGENT_TEAMS = [
  {
    name: 'Agente Explorador',
    tag: 'Naturaleza, patrimonio y lugares',
    apis: 'OpenTripMap · Wikidata · Overpass · iNaturalist · GBIF · eBird · Flickr · Google Places',
    summary: 'Encuentra atractivos culturales, museos, parques nacionales, aves y biodiversidad verificada.',
  },
  {
    name: 'Agente Eventos y Experiencias',
    tag: 'Agenda cultural y gratuita',
    apis: 'Agenda MCJ · Ticketmaster · Catálogo local · Google Places',
    summary: 'Filtra conciertos, ferias, exposiciones, actividades familiares y eventos gratuitos por provincia y fecha.',
  },
  {
    name: 'Agente Planificador',
    tag: 'Rutas, clima, presupuesto y seguridad',
    apis: 'OpenRouteService · Google Routes · Open-Meteo · Hacienda · RECOPE · Bomberos CR',
    summary: 'Organiza itinerarios por días diferenciando siempre tarifas reales oficiales de estimaciones.',
  },
]

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Explorá el mapa vivo',
    text: 'Filtrá por provincia, cantón, categoría, entrada gratuita o accesibilidad Ley 7600 y revisá fichas verificadas.',
  },
  {
    step: '02',
    title: 'Preguntá al especialista ideal',
    text: 'El Orquestador selecciona solo los agentes necesarios para responder con fuentes citadas y sin datos inventados.',
  },
  {
    step: '03',
    title: 'Planificá tu viaje y costos',
    text: 'Calculá distancias reales, combustible RECOPE, tipo de cambio Hacienda, clima, calidad del aire y gastos compartidos.',
  },
  {
    step: '04',
    title: 'Sellá tu pasaporte y aportá',
    text: 'Registrá tus visitas para coleccionar sellos de tinta, reportá correcciones útiles y compartí rutas con moderación humana.',
  },
]

const DATA_GROUPS = [
  {
    title: 'Instituciones de Costa Rica',
    items: ['Ministerio de Hacienda (Tipo de cambio)', 'RECOPE (Precios de combustible)', 'Ministerio de Cultura y Juventud (Agenda)', 'Bomberos de Costa Rica (Seguridad)', 'SINAC · Ley 7600'],
  },
  {
    title: 'Naturaleza y ciencia ciudadana',
    items: ['iNaturalist (Observaciones)', 'GBIF (Registros biológicos)', 'eBird (Avistamiento de aves)', 'Open-Meteo (Clima y calidad del aire)'],
  },
  {
    title: 'Cartografía, rutas y patrimonio',
    items: ['MapTiler (Mosaicos y geocodificación)', 'OpenStreetMap & Overpass', 'OpenRouteService & Google Routes', 'OpenTripMap & Wikidata', 'Wikimedia Commons & Flickr CC'],
  },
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
      {/* 1. Editorial Masthead */}
      <header className="about-hero-card">
        <div className="about-hero-copy">
          <span className="about-kicker">
            <BookOpen size={14} aria-hidden="true" /> Manifiesto de Bitácora · Edición Costa Rica 2026
          </span>
          <h1>Qué es RUTEA</h1>
          <p className="about-handwriting">
            &ldquo;Una guía viva, verificable y accesible para conocer Costa Rica con respeto.&rdquo;
          </p>
          <p className="about-lead">
            <strong>RUTEA</strong> es una plataforma turística inteligente enfocada en Costa Rica que une cartografía
            interactiva, fuentes oficiales en tiempo real, ciencia ciudadana, accesibilidad documentada bajo la{' '}
            <strong>Ley 7600</strong>, inteligencia artificial distribuida y un <strong>pasaporte digital de sellos</strong>{' '}
            para que cada recorrido sea informado, seguro y memorable.
          </p>
          <div className="about-hero-actions">
            <button type="button" className="about-btn-primary" onClick={(event) => {
              triggerDropletBurst(event, 'nature', { count: 14, radius: 52 })
              onNavigate('explorar')
            }}>
              <Compass size={16} aria-hidden="true" /> Explorar Adónde ir
            </button>
            <button type="button" className="about-btn-secondary" onClick={(event) => {
              triggerDropletBurst(event, 'stamp', { count: 14, radius: 52 })
              onStartExhibition()
            }}>
              <Navigation size={16} aria-hidden="true" /> Iniciar recorrido guiado
            </button>
            <button type="button" className="about-btn-ghost" onClick={(event) => {
              triggerDropletBurst(event, 'stamp', { count: 12, radius: 46 })
              onNavigate('pasaporte')
            }}>
              <Stamp size={16} aria-hidden="true" /> Ir a Mi pasaporte
            </button>
          </div>
        </div>

        {/* Live Platform Pulse */}
        <aside className="about-pulse-grid" aria-label="Indicadores reales de la plataforma">
          <div className="about-pulse-tile">
            <span>Catálogo vivo</span>
            <strong>{placesCount || '—'}</strong>
            <small>destinos documentados</small>
          </div>
          <div className="about-pulse-tile">
            <span>Cobertura nacional</span>
            <strong>{provincesCount} · {cantonsCount}</strong>
            <small>provincias y cantones</small>
          </div>
          <div className="about-pulse-tile">
            <span>Inteligencia Artificial</span>
            <strong>12</strong>
            <small>1 orquestador · 3 especialistas · 8 agentes</small>
          </div>
          <div className="about-pulse-tile">
            <span>Integraciones API</span>
            <strong>{apiSummary ? `${apiSummary.active} / ${apiSummary.total}` : '20'}</strong>
            <small>fuentes reales preparadas</small>
          </div>
        </aside>
      </header>

      {/* 2. 4 Core Pillars */}
      <section className="about-section" aria-labelledby="about-pillars-title">
        <div className="about-section-head">
          <span className="about-eyebrow">Arquitectura de experiencia</span>
          <h2 id="about-pillars-title">Los cuatro pilares de RUTEA</h2>
          <p>Cada función existe con backend real, persistencia en PostgreSQL y fuentes trazables.</p>
        </div>

        <div className="about-pillars-grid">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon
            return (
              <article key={pillar.id} className={`about-pillar-card about-pillar--${pillar.tone}`}>
                <div className="about-pillar-top">
                  <span className="about-pillar-icon"><Icon size={20} aria-hidden="true" /></span>
                  <span className="about-pillar-eyebrow">{pillar.eyebrow}</span>
                </div>
                <h3>{pillar.title}</h3>
                <p>{pillar.description}</p>
                <button
                  type="button"
                  className="about-pillar-link"
                  onClick={() => onNavigate(pillar.action.view, pillar.action.preset)}
                >
                  {pillar.cta} <ArrowRight size={15} aria-hidden="true" />
                </button>
              </article>
            )
          })}
        </div>
      </section>

      {/* 3. How RUTEA Works (4-step Timeline) */}
      <section className="about-section about-paper-band" aria-labelledby="about-flow-title">
        <div className="about-section-head">
          <span className="about-eyebrow">Flujo del viajero</span>
          <h2 id="about-flow-title">Cómo funciona tu bitácora paso a paso</h2>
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

      {/* 4. Multi-Agent Architecture Explanation */}
      <section className="about-section" aria-labelledby="about-agents-title">
        <div className="about-section-head">
          <span className="about-eyebrow">Sistema de agentes especializados</span>
          <h2 id="about-agents-title">Cómo se distribuye la inteligencia artificial</h2>
          <p>
            En lugar de sobrecargar un único agente, el <strong>Orquestador RUTEA</strong> enruta tu consulta solo al
            especialista que hace falta y conserva los <strong>8 agentes registrados</strong> (Pregúntale, Itinerario,
            Accesibilidad, Maleta y clima, Presupuesto, Moderación, Recuerdos y Privacidad).
          </p>
        </div>

        <div className="about-agents-grid">
          {AGENT_TEAMS.map((team) => (
            <article key={team.name} className="about-agent-card">
              <span className="about-agent-tag">{team.tag}</span>
              <h3>{team.name}</h3>
              <p>{team.summary}</p>
              <div className="about-agent-apis">
                <Database size={13} aria-hidden="true" />
                <span>{team.apis}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 5. Real Data Ecosystem + Privacy / Ethics */}
      <section className="about-split-info">
        <article className="about-info-box">
          <h3><Leaf size={18} aria-hidden="true" /> Fuentes oficiales y ciencia abierta</h3>
          <div className="about-sources-list">
            {DATA_GROUPS.map((group) => (
              <div key={group.title} className="about-source-group">
                <strong>{group.title}</strong>
                <div className="about-source-chips">
                  {group.items.map((item) => (
                    <span key={item} className="about-source-chip">{item}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="about-info-box about-info-box--ethics">
          <h3><LockKeyhole size={18} aria-hidden="true" /> Privacidad, roles y compromiso ético</h3>
          <ul className="about-ethics-list">
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span><strong>Ley 8968 de Costa Rica:</strong> tu pasaporte es privado por defecto, podés desactivar la personalización o eliminar tu cuenta en cualquier momento.</span>
            </li>
            <li>
              <Accessibility size={16} aria-hidden="true" />
              <span><strong>Ley 7600 sin datos inventados:</strong> distinguimos siempre evidencia verificada de información desconocida, y estimaciones de precios oficiales.</span>
            </li>
            <li>
              <Users size={16} aria-hidden="true" />
              <span><strong>Comunidad moderada:</strong> reseñas, fotos públicas, rutas compartidas y correcciones pasan por revisión humana con apoyo de roles (viajero, negocio, moderación, auditoría y administración).</span>
            </li>
          </ul>
          <div className="about-legal-links">
            <a href="/privacidad.html">Política de privacidad</a>
            <a href="/terminos.html">Términos de uso</a>
            <button type="button" className="about-inline-btn" onClick={() => onNavigate('comunidad')}>
              Explorar comunidad →
            </button>
          </div>
        </article>
      </section>

      {/* 6. Preserved Interactive Exhibition + Recommendations */}
      <section className="about-preserved-row">
        <article className="about-exhibit-card">
          <div>
            <span className="about-eyebrow">Demostración guiada</span>
            <h2>Recorre RUTEA en la exposición</h2>
            <p>Encontrá un destino, consultá un agente especializado y mirá cómo cambia tu pasaporte con cada visita.</p>
          </div>
          <button type="button" className="about-btn-primary" onClick={onStartExhibition}>
            Iniciar recorrido guiado
          </button>
        </article>

        <article className="about-recs-card" aria-label="Recomendado por RUTEA">
          <h2>Recomendado por RUTEA</h2>
          {recommendedPlaces.length === 0 ? (
            <p>Aún no hay lugares con suficientes visitas, favoritos y opiniones verificadas. ¡Sé de las primeras personas en registrar visitas y reseñas!</p>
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
                    Buscar ficha
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* 7. Visual Costa Rica Wonders Carousel */}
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
