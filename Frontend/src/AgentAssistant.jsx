import { useCallback, useEffect, useRef, useState } from 'react'
import { Brain, History, MessageSquarePlus, Sparkles, Trash2 } from 'lucide-react'
import ExchangeRate from './ExchangeRate'
import RuteaLoader from './RuteaLoader'
import { api } from './services/api'
import { triggerDropletBurst } from './utils/burst'

const EXCLUDED_MEMORY = new Set(['moderacion', 'privacidad'])

export default function AgentAssistant({
  agent = null,
  available = true,
  autoSend = false,
  token,
  restricted = false,
  provinces = [],
  cantons = [],
  openPassport,
  onSaveItinerary,
  context = null,
}) {
  const agentId = agent?.id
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
  const [memorySaving, setMemorySaving] = useState(false)
  const [memoryFeedback, setMemoryFeedback] = useState('')
  const [memorySettingsLoaded, setMemorySettingsLoaded] = useState(false)
  const [selectedDraftSlugs, setSelectedDraftSlugs] = useState([])
  const autoSendStarted = useRef(false)
  const lastTravelPrompt = useRef('')

  const supportsMemory = Boolean(token && agentId) && !EXCLUDED_MEMORY.has(agentId) && agentId !== 'orquestador'

  useEffect(() => {
    if (!supportsMemory) return undefined
    const controller = new AbortController()
    Promise.all([
      api('agents/memory/settings', { token, signal: controller.signal }).catch(() => null),
      api(`agents/conversations?agent_id=${encodeURIComponent(agentId)}&limit=5`, { token, signal: controller.signal }).catch(() => ({ conversations: [] })),
    ]).then(([memRes, convRes]) => {
      if (controller.signal.aborted) return
      if (memRes?.settings) setMemorySettings(memRes.settings)
      else setMemoryFeedback('No se pudo cargar el estado de la memoria. Recarga la página e inténtalo de nuevo.')
      setMemorySettingsLoaded(true)
      setConversations(convRes?.conversations ?? [])
    })
    return () => controller.abort()
  }, [agentId, token, supportsMemory])

  async function saveConsent(enabled) {
    setMemorySaving(true)
    setMemoryFeedback('')
    try {
      const res = await api('agents/memory/settings', {
        token,
        method: 'PUT',
        body: { enabled },
      })
      if (!res?.settings) throw new Error('El servidor no confirmó el cambio.')
      setMemorySettings(res.settings)
      setMemorySettingsLoaded(true)
      setMemoryFeedback(enabled ? 'Memoria activada. Puedes cambiarla o borrarla desde Ajustes.' : 'Memoria desactivada. No guardaremos nuevos recuerdos.')
    } catch (failure) {
      setMemoryFeedback(`No se pudo guardar el consentimiento. ${failure.message}`)
    } finally {
      setMemorySaving(false)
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

  const sendQuery = useCallback(async (customPrompt = prompt, customProvince = provinceSlug) => {
    if (!agentId) {
      setError('Este asistente no está disponible en este momento.')
      return
    }
    if (!available) {
      setError('El servicio de recomendaciones no está configurado todavía.')
      return
    }
    const text = String(customPrompt ?? '').trim()
    if (text.length < 5) {
      setError('Escribe una consulta de al menos 5 caracteres.')
      return
    }
    setError('')
    setBusy(true)
    lastTravelPrompt.current = text
    const effectiveProvince = customProvince || context?.provinceSlug || null
    const requestContext = context ? { ...context } : null
    if (effectiveProvince && requestContext) {
      delete requestContext.ubicacionActual
      delete requestContext.location
    }
    try {
      const response = await api(`agents/${agentId}`, {
        token,
        method: 'POST',
        body: {
          prompt: text,
          provinceSlug: effectiveProvince,
          cantonCode: cantonCode || null,
          ...(conversationId ? { conversation_id: conversationId } : {}),
          ...(requestContext ? { context_ref: requestContext } : {}),
        },
      })
      setResult(response)
      setSelectedDraftSlugs(response.itineraryDraft?.stops?.map((stop) => stop.slug) ?? [])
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
  }, [agentId, available, cantonCode, context, conversationId, prompt, provinceSlug, token])

  useEffect(() => {
    if (!autoSend || !available || !agentId || !prompt.trim() || autoSendStarted.current) return
    autoSendStarted.current = true
    void sendQuery(prompt)
  }, [agentId, autoSend, available, prompt, sendQuery])

  async function forgetThis() {
    await sendQuery('Olvida eso por favor')
  }

  const needsConsent = supportsMemory
    && memorySettingsLoaded
    && memorySettings
    && memorySettings.agent_memory_consent_at == null
    && memorySettings.agent_memory_enabled == null

  const resumable = conversations.find((c) => c.status === 'open' && c.message_count > 0)

  if (!agentId) return <p role="alert">Este asistente no está disponible en este momento.</p>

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
                <button type="button" className="p06-btn-primary" disabled={memorySaving} onClick={() => saveConsent(true)}>
                  {memorySaving ? 'Guardando…' : 'Activar memoria'}
                </button>
                <button type="button" className="secondary" disabled={memorySaving} onClick={() => saveConsent(false)}>
                  {memorySaving ? 'Guardando…' : 'Ahora no'}
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}
      {memoryFeedback && <p role="status" className="field-note">{memoryFeedback}</p>}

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
      {!available && !restricted && (
        <p className="field-note" role="status">Las consultas de este agente están pausadas. Las recomendaciones automáticas volverán cuando el servicio esté disponible.</p>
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

      {result?.itineraryDraft?.stops?.length > 0 && (
        <section className="p06-itinerary-draft" aria-label="Propuesta de itinerario editable">
          <h3>{result.itineraryDraft.title}</h3>
          <p>Revisa la propuesta, quita paradas que no te gusten o pide otra combinación. Solo se guardará cuando tú lo elijas.</p>
          {result.itineraryDraft.stops.map((stop) => (
            <label key={stop.slug}>
              <input type="checkbox" checked={selectedDraftSlugs.includes(stop.slug)} onChange={(event) => setSelectedDraftSlugs((current) => event.target.checked ? [...current, stop.slug] : current.filter((slug) => slug !== stop.slug))} />
              Día {stop.dayNumber} · {stop.plannedTime} · {stop.name}{stop.province ? ` (${stop.province})` : ''}
            </label>
          ))}
          <div className="p06-itinerary-actions">
            <button type="button" className="secondary" disabled={!selectedDraftSlugs.length || busy} onClick={() => onSaveItinerary?.({ ...result.itineraryDraft, stops: result.itineraryDraft.stops.filter((stop) => selectedDraftSlugs.includes(stop.slug)) })}>Crear viaje con estas paradas</button>
            <button type="button" className="secondary" disabled={busy} onClick={() => sendQuery(`${lastTravelPrompt.current || 'Planifica un viaje por Costa Rica'}. Propón otra combinación de paradas del catálogo, manteniendo el destino y la duración.`)}>Probar otra opción</button>
          </div>
        </section>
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
          {agentId === 'presupuesto' && <ExchangeRate token={token} />}
          {openPassport && agentId === 'recuerdos' && (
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
