import { useEffect, useRef, useState } from 'react'
import {
  Accessibility,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CloudRain,
  Coins,
  Compass,
  LockKeyhole,
  MapPin,
  Route,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trees,
} from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'
import RuteaLoader from './RuteaLoader'
import AgentAssistant from './AgentAssistant'
import { triggerDropletBurst } from './utils/burst'

import AgentStatusPanel from './AgentStatusPanel'
const AGENT_META = {
  orquestador: { code: 'ORQ-00', icon: Sparkles, tag: 'Coordina especialistas' },
  explorador: { code: 'ESP-01', icon: Trees, tag: 'Naturaleza y patrimonio' },
  eventos: { code: 'ESP-02', icon: CalendarDays, tag: 'Agenda cultural y gratis' },
  planificador: { code: 'ESP-03', icon: Route, tag: 'Rutas, clima y costos' },
  preguntale: { code: 'FICHA #01', icon: Compass, tag: 'CR-BOT-01' },
  itinerario: { code: 'FICHA #02', icon: MapPin, tag: 'RUTAS-SINAC' },
  accesibilidad: { code: 'FICHA #03', icon: Accessibility, tag: 'Ley 7600' },
  maleta: { code: 'FICHA #04', icon: CloudRain, tag: 'Open-Meteo' },
  presupuesto: { code: 'FICHA #05', icon: Coins, tag: 'CRC ₡ / USD $' },
  moderacion: { code: 'FICHA #06', icon: ShieldAlert, tag: 'No Dejar Rastro' },
  recuerdos: { code: 'FICHA #07', icon: BookOpen, tag: 'Crónicas' },
  privacidad: { code: 'FICHA #08', icon: LockKeyhole, tag: 'Ley 8968' },
}

export default function Agents({ token, provinces, cantons, openPassport, launch }) {
  const [catalog, setCatalog] = useState(null)
  const [selection, setSelection] = useState(launch?.id ?? '')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [allowed, setAllowed] = useState(null)
  const panel = useRef(null)
  const selected = catalog?.agents.find(({ id }) => id === selection)

  useEffect(() => {
    const controller = new AbortController()
    api('agents', { token, signal: controller.signal }).then(setCatalog).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message)
    })
    return () => controller.abort()
  }, [token, retry])

  useEffect(() => {
    if (!selected || !panel.current) return
    panel.current.scrollIntoView({ block: 'nearest' })
    panel.current.focus({ preventScroll: true })
  }, [selected])

  useEffect(() => {
    if (!token) return undefined
    const controller = new AbortController()
    api('agents/permissions', { token, signal: controller.signal }).then(({ allowed }) => {
      if (!controller.signal.aborted) setAllowed({ token, ids: allowed })
    }).catch(() => {})
    return () => controller.abort()
  }, [token, retry])

  const specialists = catalog?.agents.filter((a) => a.kind === 'specialist') ?? []
  const registered = catalog?.agents.filter((a) => a.kind !== 'specialist') ?? []

  function renderAgentCard(agent) {
    const meta = AGENT_META[agent.id] ?? { code: 'AGENTE', icon: Compass, tag: agent.audience }
    const Icon = meta.icon
    const isSelected = selected?.id === agent.id
    return (
      <button
        key={agent.id}
        type="button"
        className={`p06-agent-card ${isSelected ? 'is-selected' : ''}`}
        aria-pressed={isSelected}
        onClick={(event) => {
          triggerDropletBurst(event, 'nature', { count: 10, radius: 42 })
          setSelection(agent.id)
        }}
      >
        <div className="p06-agent-card-top">
          <span className="p06-agent-icon"><Icon size={17} aria-hidden="true" /></span>
          <span className="p06-audience-pill">{agent.audience}</span>
        </div>
        <span className="p06-ficha-code">{meta.code} · {meta.tag}</span>
        <h3>{agent.name}</h3>
        <p>{agent.description}</p>
        <div className="p06-agent-card-foot">
          <span>{isSelected ? 'Activo en panel' : 'Abrir agente'}</span>
          {isSelected ? <CheckCircle2 size={15} aria-hidden="true" /> : <ArrowRight size={15} aria-hidden="true" />}
        </div>
      </button>
    )
  }

  return (
    <section className="p06-agents-page" aria-labelledby="p06-title">
      <AgentStatusPanel token={token} />
      <header className="rutea-page-hero rutea-page-hero--agents">
        <img className="rutea-page-hero-bg" src={photos.forest.src} alt="" aria-hidden="true" />
        <div className="rutea-page-hero-scrim" aria-hidden="true" />
        <div className="rutea-page-hero-inner">
          <div className="rutea-page-hero-top">
            <span className="rutea-page-hero-kicker">
              <Compass size={13} aria-hidden="true" /> Cuaderno táctico de expedición · Mesa central
            </span>
            <aside className="rutea-page-hero-pill rutea-page-hero-pill--live" aria-label="Estado del sistema de IA">
              <span className="rutea-live-dot" aria-hidden="true" />
              {catalog?.available ? 'Gemini en línea' : 'Gemini sin configurar'} · {catalog?.credentialsConfigured ?? 0} llaves
            </aside>
          </div>

          <div className="rutea-page-hero-grid">
            <div className="rutea-page-hero-copy">
              <p className="rutea-page-hero-script">Inteligencia local con fuentes verificadas</p>
              <h1 id="p06-title">Tu equipo de exploración</h1>
              <p>
                El Orquestador activa únicamente al especialista necesario (Explorador, Eventos o Planificador), o consultá
                directamente los ocho agentes registrados con fuentes verificables de Costa Rica.
              </p>

              <div className="rutea-page-hero-metrics">
                <span className="rutea-hero-chip rutea-hero-chip--emerald">
                  <Sparkles size={14} aria-hidden="true" />
                  <strong>{specialists.length || 4}</strong> núcleo especialista
                </span>
                <span className="rutea-hero-chip rutea-hero-chip--sky">
                  <Compass size={14} aria-hidden="true" />
                  <strong>{registered.length || 8}</strong> agentes de campo
                </span>
                <span className="rutea-hero-chip rutea-hero-chip--amber">
                  <ShieldCheck size={14} aria-hidden="true" />
                  Verificá siempre fuentes y tarifas reales
                </span>
              </div>
            </div>

            <div className="rutea-page-hero-polaroids" aria-hidden="true">
              <figure className="rutea-hero-polaroid rutea-hero-polaroid--back">
                <img src={photos.sloth.src} alt="" loading="lazy" />
                <figcaption>Explorador</figcaption>
              </figure>
              <figure className="rutea-hero-polaroid rutea-hero-polaroid--front">
                <img src={photos.national.src} alt="" loading="lazy" />
                <figcaption>Cultura y rutas</figcaption>
              </figure>
            </div>
          </div>
        </div>
      </header>

      {error && (
        <div className="panel" role="alert">
          <p>{error}</p>
          <button onClick={() => { setError(''); setRetry((value) => value + 1) }}>Reintentar</button>
        </div>
      )}
      {!catalog && !error && (
        <RuteaLoader
          title="Convocando a los agentes de campo…"
          subtitle="Preparando guías de ruta, clima y territorio tico"
        />
      )}

      {catalog && (
        <>
          {!catalog.available && (
            <p className="field-note" role="status">Gemini todavía no está configurado en este entorno.</p>
          )}

          {selected ? (
            <div className="p06-agent-page">
              <button type="button" className="tn-btn tn-btn-secondary" onClick={() => setSelection('')}>
                <ArrowRight size={15} aria-hidden="true" style={{ transform: 'rotate(180deg)' }} /> Volver al equipo de agentes
              </button>
              <div ref={panel} tabIndex={-1} id="consulta-agente" className="p06-agent-page-form">
                <AgentAssistant
                  key={selected.id}
                  agent={selected}
                  available={catalog.available}
                  token={token}
                  restricted={Boolean(allowed?.token === token && !allowed.ids.includes(selected.id))}
                  provinces={provinces}
                  cantons={cantons}
                  openPassport={openPassport}
                  context={selected.id === launch?.id ? launch : null}
                />
              </div>
            </div>
          ) : (
            <div className="p06-workbench">
              <div className="p06-roster-col">
                <div>
                  <div className="p06-group-head">
                    <h2>Orquestador y tres especialistas</h2>
                    <span>Enrutamiento inteligente</span>
                  </div>
                  <div className="p06-cards-grid">
                    {specialists.map(renderAgentCard)}
                  </div>
                </div>

                <div>
                  <div className="p06-group-head">
                    <h2>Asistentes de bitácora disponibles (8)</h2>
                    <span>Cotejo activo</span>
                  </div>
                  <div className="p06-cards-grid">
                    {registered.map(renderAgentCard)}
                  </div>
                </div>

                <aside className="field-note">
                  <strong>Consejo de expedición naturalista</strong>
                  <p style={{ margin: '4px 0 0' }}>
                    Los agentes de RUTEA contrastan fichas técnicas, pronósticos de Open-Meteo, precios oficiales de RECOPE,
                    tipo de cambio de Hacienda y registros científicos (iNaturalist, GBIF, eBird).
                  </p>
                </aside>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
