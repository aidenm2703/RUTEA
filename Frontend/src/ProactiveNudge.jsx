import { useEffect, useMemo, useState } from 'react'
import { Bot, X } from 'lucide-react'
import { api } from './services/api'
import './ProactiveNudge.css'

const AGENT_NAMES = {
  explorador: 'Explorador', maleta: 'Maleta', accesibilidad: 'Accesibilidad', preguntale: 'Pregúntale',
  itinerario: 'Itinerario', planificador: 'Planificador', presupuesto: 'Presupuesto', recuerdos: 'Recuerdos',
}

const DISMISSED_KEY = 'rutea-nudge-dismissed'

function readDismissed() {
  try { return new Set(JSON.parse(sessionStorage.getItem(DISMISSED_KEY) || '[]')) } catch { return new Set() }
}

function rememberDismissed(id) {
  try {
    const next = [...readDismissed(), id].slice(-50)
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
  } catch { /* almacenamiento no disponible: solo se oculta en esta vista */ }
}

/**
 * Sugerencia que el agente da sin que la persona escriba nada.
 * Se pide una vez por cambio real de contexto y se muestra una sola tarjeta por pantalla.
 */
export default function ProactiveNudge({ surface, token, context }) {
  const [suggestion, setSuggestion] = useState(null)
  const [dismissed, setDismissed] = useState(() => readDismissed())

  // Clave estable: evita pedir de nuevo si el objeto cambia pero el contenido no.
  const contextKey = useMemo(() => {
    try { return JSON.stringify(context ?? {}) } catch { return '' }
  }, [context])

  useEffect(() => {
    if (!token || !surface) return undefined
    const controller = new AbortController()
    api('agents/proactive', {
      token,
      method: 'POST',
      signal: controller.signal,
      body: { surface, context: JSON.parse(contextKey || '{}') },
    }).then((res) => {
      if (!controller.signal.aborted) setSuggestion(res.suggestions?.[0] ?? null)
    }).catch(() => {
      if (!controller.signal.aborted) setSuggestion(null)
    })
    return () => controller.abort()
  }, [surface, token, contextKey])

  if (!token || !suggestion || dismissed.has(suggestion.id)) return null

  const agentName = AGENT_NAMES[suggestion.agentId] ?? 'RUTEA'

  return (
    <aside className="proactive-nudge" aria-label={`Sugerencia del agente ${agentName}`} aria-live="polite">
      <Bot size={18} aria-hidden="true" />
      <div className="proactive-nudge-body">
        <small>Agente {agentName}</small>
        <strong>{suggestion.title}</strong>
        <p>{suggestion.body}</p>
      </div>
      <button
        type="button"
        className="proactive-nudge-close"
        aria-label="Ocultar sugerencia"
        onClick={() => {
          rememberDismissed(suggestion.id)
          setDismissed(readDismissed())
        }}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </aside>
  )
}
