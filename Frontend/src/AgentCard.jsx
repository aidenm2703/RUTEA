import { useEffect, useState } from 'react'
import { BookOpen, CalendarDays, Compass, Coins, Accessibility, Languages, ListChecks, Briefcase, MessageCircle, Route, ShieldCheck, Sparkles, Stamp, Trees } from 'lucide-react'
import { api } from './services/api'
import AgentAssistant from './AgentAssistant'
import './AgentCard.css'

const ICONS = {
  explorador: Compass,
  eventos: CalendarDays,
  planificador: Route,
  itinerario: ListChecks,
  presupuesto: Coins,
  maleta: Briefcase,
  accesibilidad: Accessibility,
  preguntale: MessageCircle,
  biodiversidad: Trees,
  sellos: Stamp,
  recuerdos: BookOpen,
  cultura: Languages,
  moderacion: ShieldCheck,
  privacidad: ShieldCheck,
  orquestador: Sparkles,
}

// Catálogo de chat compartido entre tarjetas: se pide una sola vez por sesión.
let catalogPromise = null
function loadCatalog(token) {
  if (!catalogPromise) {
    catalogPromise = api('agents', { token }).catch((error) => {
      catalogPromise = null
      throw error
    })
  }
  return catalogPromise
}

/**
 * Tarjeta de un agente dentro de su sección. Saluda con su nombre y función, recuerda lo que la persona
 * permitió guardar y, si el agente conversa, ofrece el chat como recurso secundario.
 */
export default function AgentCard({ agentId, token, initialPrompt = null, context = null, compact = false, autoRun = false }) {
  const [greeting, setGreeting] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [open, setOpen] = useState(Boolean(initialPrompt))

  useEffect(() => {
    if (!token || !agentId) return undefined
    const controller = new AbortController()
    api(`agents/greeting?agent=${encodeURIComponent(agentId)}`, { token, signal: controller.signal })
      .then(setGreeting)
      .catch(() => { if (!controller.signal.aborted) setGreeting(null) })
    return () => controller.abort()
  }, [agentId, token])

  useEffect(() => {
    if (!token || !greeting?.chat) return undefined
    let cancelled = false
    loadCatalog(token).then((res) => {
      if (!cancelled) setCatalog(res)
    }).catch(() => { if (!cancelled) setCatalog(null) })
    return () => { cancelled = true }
  }, [token, greeting?.chat])

  if (!token || !greeting) return null

  const Icon = ICONS[agentId] ?? Sparkles
  const agent = catalog?.agents?.find((item) => item.id === agentId) ?? null
  const canChat = Boolean(greeting.chat && agent)

  return (
    <article className={`agent-card${compact ? ' agent-card--compact' : ''}`} aria-label={`Agente ${greeting.nombre}`}>
      <header className="agent-card-head">
        <span className="agent-card-icon" aria-hidden="true"><Icon size={18} /></span>
        <div>
          <strong className="agent-card-name">{greeting.nombre}</strong>
          <small className="agent-card-role">{greeting.funcion}</small>
        </div>
      </header>

      <p className="agent-card-greeting">{greeting.saludo}</p>
      {greeting.recuerdo && <p className="agent-card-memory"><span aria-hidden="true">✦</span> {greeting.recuerdo}</p>}
      {!greeting.memoriaActiva && (
        <p className="agent-card-hint">Activa la memoria en Ajustes si quieres que recuerde tus gustos.</p>
      )}

      {canChat && !open && (
        <button type="button" className="agent-card-chat-btn" onClick={() => setOpen(true)}>
          <MessageCircle size={14} aria-hidden="true" /> Hablar con {greeting.nombre}
        </button>
      )}

      {canChat && open && (
        <div className="agent-card-chat">
          <AgentAssistant
            key={agent.id}
            agent={agent}
            available={catalog?.available !== false}
            autoSend={autoRun}
            token={token}
            context={initialPrompt ? { prompt: initialPrompt, ...(context ?? {}) } : context}
          />
        </div>
      )}
    </article>
  )
}
