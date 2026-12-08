import { useEffect, useMemo, useState } from 'react'
import { Bot, Brain, ChevronDown, History, LoaderCircle, MessageCircle, MessageSquarePlus, Send, Sparkles, Trash2, X } from 'lucide-react'
import ExchangeRate from './ExchangeRate'
import RuteaLoader from './RuteaLoader'
import { api } from './services/api'
import { triggerDropletBurst } from './utils/burst'
import './AgentAssistant.css'

const EXCLUDED_MEMORY = new Set(['moderacion', 'privacidad'])

const suggestions = {
  maleta: ['¿Qué debería empacar para este viaje?', '¿Qué cambia según el pronóstico?'],
  presupuesto: ['Resume mis gastos y costos estimados.', '¿Dónde puedo reducir gastos?'],
  itinerario: ['Organiza mis paradas por día.', '¿Qué orden reduce los traslados?'],
  accesibilidad: ['¿Qué accesibilidad está documentada?', '¿Qué debería confirmar antes de ir?'],
  preguntale: ['¿Qué debería saber antes de visitar?', 'Recomiéndame una alternativa cercana.'],
  recuerdos: ['Ayúdame a redactar este recuerdo.', 'Propón un título para esta bitácora.'],
  moderacion: ['Revisa este contenido y señala riesgos.'],
  privacidad: ['Revisa este aporte por datos personales.'],
  explorador: ['¿Qué naturaleza puedo observar aquí?', '¿Qué otros sitios cercanos recomiendas?'],
  eventos: ['¿Qué eventos próximos encajan con este plan?'],
  planificador: ['Organiza las paradas y estima traslados.'],
  orquestador: ['Ayúdame a decidir qué hacer en este viaje.'],
}

const roleAccess = {
  moderacion: ['admin', 'moderator'], privacidad: ['admin', 'auditor'],
  preguntale: ['traveler', 'admin'], itinerario: ['traveler', 'admin'], accesibilidad: ['traveler', 'admin'],
  maleta: ['traveler', 'admin'], presupuesto: ['traveler', 'admin'], recuerdos: ['traveler', 'admin'],
  explorador: ['traveler', 'admin'], eventos: ['traveler', 'admin'], planificador: ['traveler', 'admin'], orquestador: ['traveler', 'admin'],
}

function InlineAgentAssistant({ agentId, token, context = {}, title, compact = false, floating = false, role }) {
  const [allowed, setAllowed] = useState(false)
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [province, setProvince] = useState(context.provinceSlug ?? '')
  const [cantonCode, setCantonCode] = useState(context.cantonCode ?? '')

  useEffect(() => {
    if (!token || role) return undefined
    const controller = new AbortController()
    api('agents/permissions', { token, signal: controller.signal }).then(({ allowed: ids = [] }) => {
      if (!controller.signal.aborted) setAllowed(ids.includes(agentId))
    }).catch(() => setAllowed(false))
    return () => controller.abort()
  }, [agentId, role, token])

  const hasAccess = role ? (roleAccess[agentId]?.includes(role) ?? false) : allowed

  const contextText = useMemo(() => {
    try { return JSON.stringify(context).slice(0, 1800) } catch { return '' }
  }, [context])

  async function ask(text = question) {
    const clean = text.trim()
    if (clean.length < 5 || busy) return
    setBusy(true); setError(''); setAnswer(null)
    const prompt = `${contextText ? `Contexto de la pantalla actual (datos de RUTEA):\n${contextText}\n\n` : ''}${clean}`.slice(0, 2500)
    try {
      const response = await api(`agents/${agentId}`, { token, method: 'POST', body: {
        prompt, provinceSlug: province || null, cantonCode: cantonCode || null,
      } })
      setAnswer(response)
    } catch (failure) {
      setError(failure.status === 429 ? 'Llegaste al límite de consultas. Espera un minuto y vuelve a intentarlo.'
        : failure.status === 403 ? 'Tu rol no tiene acceso a este asistente.'
          : failure.message || 'El asistente no está disponible ahora.')
    } finally { setBusy(false) }
  }

  if (!token || !hasAccess) return null
  return (
    <div className={`agent-assistant ${compact ? 'agent-assistant--compact' : ''} ${floating ? 'agent-assistant--floating' : ''}`}>
      <button type="button" className="agent-assistant-trigger" aria-expanded={open} aria-label={title || `Abrir asistente ${agentId}`} onClick={() => setOpen((value) => !value)}>
        <MessageCircle size={17} aria-hidden="true" /> <span>{title || `Asistente ${agentId}`}</span><ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && <section className="agent-assistant-panel" aria-label={`Consulta al agente ${agentId}`}>
        <header><span><Bot size={17} /> {title || `RUTEA · ${agentId}`}</span><button type="button" aria-label="Cerrar asistente" onClick={() => setOpen(false)}><X size={17} /></button></header>
        {contextText && <p className="agent-assistant-context">Usaré el contexto de esta pantalla para responder.</p>}
        {(agentId === 'maleta' || agentId === 'itinerario' || agentId === 'planificador' || agentId === 'orquestador') && <div className="agent-assistant-selects">
          {context.provinces?.length > 0 && <select aria-label="Provincia para el asistente" value={province} onChange={(event) => setProvince(event.target.value)}><option value="">Todas las provincias</option>{context.provinces.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select>}
          {context.cantons?.length > 0 && <select aria-label="Cantón para el asistente" value={cantonCode} onChange={(event) => setCantonCode(event.target.value)}><option value="">Cantón opcional</option>{context.cantons.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}</select>}
        </div>}
        <div className="agent-assistant-suggestions">{(suggestions[agentId] ?? []).map((item) => <button key={item} type="button" onClick={() => { setQuestion(item); void ask(item) }}>{item}</button>)}</div>
        <form onSubmit={(event) => { event.preventDefault(); void ask() }}>
          <label className="sr-only" htmlFor={`assistant-${agentId}`}>Tu pregunta</label>
          <textarea id={`assistant-${agentId}`} value={question} minLength={5} maxLength={2500} rows={3} placeholder="Escribe tu consulta…" onChange={(event) => setQuestion(event.target.value)} />
          <button type="submit" disabled={busy || question.trim().length < 5} aria-label="Enviar pregunta">{busy ? <LoaderCircle className="agent-assistant-spin" size={17} /> : <Send size={17} />} Consultar</button>
        </form>
        {busy && <p role="status">Consultando al asistente…</p>}
        {error && <p className="agent-assistant-error" role="alert">{error}</p>}
        {answer && <div className="agent-assistant-answer" aria-live="polite"><strong>Respuesta</strong><p>{answer.answer}</p>{answer.sources?.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.label}</a>)}</div>}
      </section>}
    </div>
  )
}

function DeskAgentAssistant({
  agent,
  available = true,
  token,
  restricted = false,
  provinces = [],
  cantons = [],
  openPassport,
  context = null,
}) {
  const [prompt, setPrompt] = useState(context?.prompt ?? '')
  const [provinceSlug, setProvinceSlug] = useState('')
  const [cantonCode, setCantonCode] = useState('')
  const [conversationId, setConversationId] = useState(null)
  const [messages, setMessages] = useState([])
  const [conversations, setConversations] = useState([])
  const [memorySettings, setMemorySettings] = useState(null)
  const [usedMemories, setUsedMemories] = useState([])
  const [showMemoriesUsed, setShowMemoriesUsed] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const supportsMemory = Boolean(token) && !EXCLUDED_MEMORY.has(agent.id) && agent.id !== 'orquestador'

  useEffect(() => {
    if (!supportsMemory) return undefined
    const controller = new AbortController()
    Promise.all([
      api('agents/memory/settings', { token, signal: controller.signal }).catch(() => null),
      api(`agents/conversations?agent_id=${encodeURIComponent(agent.id)}&limit=5`, { token, signal: controller.signal }).catch(() => ({ conversations: [] })),
    ]).then(([memRes, convRes]) => {
      if (controller.signal.aborted) return
      if (memRes?.settings) setMemorySettings(memRes.settings)
      setConversations(convRes?.conversations ?? [])
    })
    return () => controller.abort()
  }, [agent.id, token, supportsMemory])

  async function saveConsent(enabled) {
    try {
      const res = await api('agents/memory/settings', {
        token,
        method: 'PUT',
        body: { enabled },
      })
      setMemorySettings(res.settings)
    } catch (failure) {
      setError(failure.message)
    }
  }

  async function loadConversation(convId) {
    setError('')
    try {
      const res = await api(`agents/conversations/${convId}`, { token })
      setConversationId(convId)
      setMessages(res.messages ?? [])
    } catch (failure) {
      setError(failure.message)
    }
  }

  function startNewConversation() {
    setConversationId(null)
    setMessages([])
    setResult(null)
    setUsedMemories([])
  }

  async function sendQuery(customPrompt = prompt, customProvince = provinceSlug) {
    const text = String(customPrompt ?? '').trim()
    if (text.length < 5) {
      setError('Escribe una consulta de al menos 5 caracteres.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const response = await api(`agents/${agent.id}`, {
        token,
        method: 'POST',
        body: {
          prompt: text,
          provinceSlug: customProvince || null,
          cantonCode: cantonCode || null,
          ...(conversationId ? { conversation_id: conversationId } : {}),
          ...(context ? { context_ref: context } : {}),
        },
      })
      setResult(response)
      if (response.conversation_id) setConversationId(response.conversation_id)
      if (Array.isArray(response.usedMemories)) setUsedMemories(response.usedMemories)
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', content: text },
        { id: `a-${Date.now() + 1}`, role: 'assistant', content: response.answer },
      ])
      setPrompt('')
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function forgetThis() {
    await sendQuery('Olvida eso por favor')
  }

  const needsConsent = supportsMemory
    && memorySettings
    && memorySettings.agent_memory_consent_at == null
    && memorySettings.agent_memory_enabled == null

  const resumable = conversations.find((c) => c.status === 'open' && c.message_count > 0)

  return (
    <div className="p06-desk-panel">
      <div className="p06-desk-head">
        <div>
          <span className="p06-desk-eyebrow">Asistente RUTEA</span>
          <h2>{agent.name}</h2>
        </div>
        <span className="p06-desk-live-chip">{available ? 'Activo' : 'Sin clave'}</span>
      </div>

      <p className="p06-desk-desc">{agent.description}</p>

      {/* Aviso de consentimiento de memoria (primera vez) */}
      {needsConsent && (
        <aside className="p06-memory-consent" aria-label="Consentimiento de memoria">
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            <Brain size={18} aria-hidden="true" />
            <div>
              <strong>¿Activar memoria personal?</strong>
              <p style={{ margin: '4px 0 8px', fontSize: '0.82rem' }}>
                RUTEA puede recordar tus preferencias y conversaciones para personalizar tus respuestas. Puedes verlas, editarlas o borrarlas cuando quieras.
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" className="p06-btn-primary" onClick={() => saveConsent(true)}>
                  Activar memoria
                </button>
                <button type="button" className="secondary" onClick={() => saveConsent(false)}>
                  Ahora no
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Barra de conversaciones previas y botón Nueva conversación */}
      {supportsMemory && memorySettings?.agent_memory_enabled === true && (
        <div className="p06-memory-bar">
          <button type="button" className="secondary" onClick={startNewConversation}>
            <MessageSquarePlus size={14} aria-hidden="true" /> Nueva conversación
          </button>
          {resumable && resumable.id !== conversationId && (
            <button type="button" className="secondary" onClick={() => loadConversation(resumable.id)}>
              <History size={14} aria-hidden="true" /> Continuar donde quedamos
            </button>
          )}
          {usedMemories.length > 0 && (
            <button
              type="button"
              className="secondary"
              aria-expanded={showMemoriesUsed}
              onClick={() => setShowMemoriesUsed((v) => !v)}
            >
              <Sparkles size={14} aria-hidden="true" /> Recordando tus preferencias ({usedMemories.length})
            </button>
          )}
        </div>
      )}

      {showMemoriesUsed && usedMemories.length > 0 && (
        <ul className="p06-used-memories">
          {usedMemories.map((m) => (
            <li key={m.id}><strong>{m.kind}:</strong> {m.value}</li>
          ))}
        </ul>
      )}

      {conversations.length > 0 && memorySettings?.agent_memory_enabled === true && (
        <div className="p06-conv-history">
          <small>Conversaciones previas:</small>
          <div className="p06-conv-chips">
            {conversations.slice(0, 3).map((conv) => (
              <button
                key={conv.id}
                type="button"
                className={`secondary ${conversationId === conv.id ? 'is-active' : ''}`}
                onClick={() => loadConversation(conv.id)}
              >
                Retomar: {(conv.title || 'Consulta').slice(0, 28)}
              </button>
            ))}
          </div>
        </div>
      )}

      {restricted && (
        <p className="field-note" role="alert">Tu rol actual no tiene permiso para ejecutar este agente.</p>
      )}

      {/* Historial de mensajes en la conversación actual */}
      {messages.length > 0 && (
        <div className="p06-thread" aria-label="Conversación">
          {messages.map((msg) => (
            <div key={msg.id} className={`p06-msg p06-msg--${msg.role}`}>
              <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{msg.content}</p>
              {msg.role === 'assistant' && memorySettings?.agent_memory_enabled === true && (
                <button
                  type="button"
                  className="p06-forget-btn"
                  onClick={forgetThis}
                  title="Olvidar este recuerdo"
                >
                  <Trash2 size={12} aria-hidden="true" /> Olvidar esto
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Sugerencias rápidas del Bloque 1 */}
      {result?.suggestions?.length > 0 && (
        <div className="p06-quick-replies" aria-label="Afinar búsqueda">
          {result.suggestions.map((label) => (
            <button
              key={label}
              type="button"
              className="secondary"
              onClick={() => sendQuery(`Quiero recomendaciones de ${label.toLowerCase()} en Costa Rica`)}
            >
              {label}
            </button>
          ))}
          {result.provinceSelector && (
            <select
              aria-label="Elegir provincia para afinar"
              value={provinceSlug}
              onChange={(event) => {
                const nextProv = event.target.value
                setProvinceSlug(nextProv)
                if (nextProv) {
                  const provName = provinces.find((p) => p.slug === nextProv)?.name || nextProv
                  sendQuery(`¿Qué me recomiendas conocer en ${provName}?`, nextProv)
                }
              }}
            >
              <option value="">Elegir provincia…</option>
              {provinces.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          )}
        </div>
      )}

      <form
        className="p06-form"
        onSubmit={(event) => {
          event.preventDefault()
          const btn = event.currentTarget.querySelector('button[type="submit"]')
          if (btn) triggerDropletBurst(btn, 'stamp', { count: 14, radius: 52 })
          sendQuery()
        }}
      >
        <label>
          Consulta
          <textarea
            rows={3}
            required
            minLength={5}
            maxLength={2500}
            value={prompt}
            placeholder={agent.example || 'Escribe tu pregunta…'}
            onChange={(event) => setPrompt(event.target.value)}
          />
        </label>

        <div className="p06-form-row">
          <label>
            Provincia (opcional)
            <select value={provinceSlug} onChange={(event) => { setProvinceSlug(event.target.value); setCantonCode('') }}>
              <option value="">Todas</option>
              {provinces.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          </label>
          <label>
            Cantón (opcional)
            <select value={cantonCode} disabled={!provinceSlug} onChange={(event) => setCantonCode(event.target.value)}>
              <option value="">Cualquiera</option>
              {cantons.filter((c) => c.province_slug === provinceSlug).map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="submit" disabled={busy || restricted || !available}>
            {busy ? 'Consultando…' : 'Consultar agente'}
          </button>
          {agent.id === 'presupuesto' && <ExchangeRate token={token} />}
          {openPassport && agent.id === 'recuerdos' && (
            <button type="button" className="secondary" onClick={openPassport}>Abrir mi pasaporte</button>
          )}
        </div>
      </form>

      {busy && <RuteaLoader variant="inline" title={`Consultando a ${agent.name}…`} />}
      {error && <p className="field-note" role="alert">{error}</p>}

      {result?.sources?.length > 0 && (
        <div className="p06-sources">
          <strong>Fuentes consultadas:</strong>
          <ul>
            {result.sources.map((s) => (
              <li key={`${s.label}-${s.url}`}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function AgentAssistant(props) {
  if (props.agent) return <DeskAgentAssistant {...props} />
  return <InlineAgentAssistant {...props} />
}
