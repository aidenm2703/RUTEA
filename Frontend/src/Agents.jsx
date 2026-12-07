import { useEffect, useRef, useState } from 'react'
import {
  Accessibility,
  ArrowRight,
  ArrowUpRight,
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
import ExchangeRate from './ExchangeRate'
import { api } from './services/api'
import RuteaLoader from './RuteaLoader'
import { triggerDropletBurst } from './utils/burst'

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
      <header className="p06-masthead">
        <div>
          <p className="eyebrow"><Compass size={15} aria-hidden="true" /> Cuaderno táctico de expedición · Mesa central</p>
          <h1 id="p06-title">Tu equipo de exploración</h1>
          <p>
            El Orquestador activa únicamente al especialista necesario (Explorador, Eventos o Planificador), o consultá
            directamente los ocho agentes registrados con fuentes verificables de Costa Rica.
          </p>
          <div className="p06-disclaimer">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Las respuestas de IA pueden contener errores. Verificá siempre fuentes oficiales y tarifas reales.</span>
          </div>
        </div>

        <aside className="p06-status-badge" aria-label="Estado del sistema de IA">
          <strong>{catalog?.available ? 'Gemini en línea' : 'Gemini sin configurar'}</strong>
          <small>{catalog?.credentialsConfigured ?? 0} llaves · 3 especialistas · 8 agentes</small>
        </aside>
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
                <AgentForm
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
          ) : <div className="p06-workbench">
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

          </div>}
        </>
      )}
    </section>
  )
}

function AgentForm({ agent, available, token, restricted, provinces, cantons, openPassport, context }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [prompt, setPrompt] = useState(context?.prompt ?? '')
  const meta = AGENT_META[agent.id] ?? { code: 'AGENTE', tag: agent.audience }

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const submitBtn = form.querySelector('button[type="submit"]') || form
    const { province, cantonCode } = Object.fromEntries(new FormData(form))
    setError('')
    setResult(null)
    setBusy(true)
    try {
      const response = await api(`agents/${agent.id}`, {
        token,
        method: 'POST',
        body: { prompt, provinceSlug: province || null, cantonCode: cantonCode || null },
      })
      setResult(response)
      triggerDropletBurst(submitBtn, 'stamp', { count: 16, radius: 60 })
    } catch (failure) {
      setError(failure.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.' : failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="p06-desk-panel">
      <div className="p06-desk-head">
        <span className="p06-desk-eyebrow">Agente activo · {meta.code}</span>
        <span className="p06-desk-live-chip">
          {restricted ? 'Acceso restringido' : 'Conexión verificada'}
        </span>
      </div>

      <h2>{agent.name}</h2>
      <p className="p06-desk-desc">{agent.description}</p>

      {['presupuesto', 'planificador'].includes(agent.id) && <ExchangeRate token={token} convert />}

      <div className="p06-example-box">
        <span><strong>Ejemplo de consulta:</strong> {agent.example}</span>
        <button
          type="button"
          className="p06-example-btn"
          onClick={() => setPrompt(agent.example)}
        >
          Usar ejemplo
        </button>
      </div>

      {!token && <button onClick={openPassport}>Iniciar sesión</button>}
      {restricted && (
        <p className="field-note" role="status">
          Disponible únicamente para el equipo de {agent.audience.toLowerCase()}.
        </p>
      )}

      {token && available && !restricted && (
        <form onSubmit={submit} style={{ display: 'grid', gap: '12px' }}>
          <label>Provincia opcional
            <select name="province" defaultValue={context?.province ?? ''}>
              <option value="">Sin especificar</option>
              {provinces.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
            </select>
          </label>
          {['maleta', 'planificador', 'orquestador'].includes(agent.id) && (
            <label>Cantón para clima y calidad del aire
              <select name="cantonCode" defaultValue={context?.canton ?? ''}>
                <option value="">Elige un cantón</option>
                {cantons.map((canton) => (
                  <option key={canton.code} value={canton.code}>{canton.name} · {canton.code}</option>
                ))}
              </select>
            </label>
          )}
          <label>Consulta específica (5–2500 caracteres)
            <textarea
              name="prompt"
              required
              minLength={5}
              maxLength={2500}
              rows={5}
              value={prompt}
              placeholder="Describí tu destino, fechas o duda…"
              onChange={(event) => setPrompt(event.target.value)}
            />
          </label>
          <small style={{ color: 'rgba(23, 63, 74, 0.68)' }}>
            Omití nombres reales, correos o teléfonos en la consulta (privacidad Ley 8968).
          </small>
          <button type="submit" disabled={busy}>
            {busy ? 'Consultando agente de campo…' : 'Consultar agente de campo'}
          </button>
        </form>
      )}

      {error && <p className="field-note" role="alert">{error}</p>}

      {result && (
        <div className="p06-answer-box" role="status">
          <div className="p06-answer-head">
            <strong>Respuesta verificada</strong>
            <span className="p06-answer-meta">
              {result.orchestration
                ? `${result.orchestration.routedTo.join(' + ')} · ${result.orchestration.model}`
                : result.meta?.model || 'Gemini RUTEA'}
            </span>
          </div>

          <p className="agent-answer" style={{ margin: 0 }}>{result.answer}</p>

          {result.weather && (
            <details>
              <summary>Pronóstico en {result.weather.place} (Open-Meteo)</summary>
              <ul>
                {result.weather.days.map(({ date, minCelsius, maxCelsius, rainProbability }) => (
                  <li key={date}>
                    {date} · {minCelsius ?? '—'} a {maxCelsius ?? '—'} °C · Lluvia {rainProbability != null ? `${rainProbability}%` : 'sin datos'}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {Boolean(result.sources?.length) && (
            <div>
              <span className="p06-desk-eyebrow" style={{ display: 'block', marginBottom: '6px' }}>
                Fuentes oficiales cotejadas
              </span>
              <ul className="p06-sources-list">
                {result.sources.map(({ label, url }) => (
                  <li key={label + url}>
                    <a href={url} target="_blank" rel="noreferrer">
                      {label} <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
