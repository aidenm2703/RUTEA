import { useEffect, useMemo, useState } from 'react'
import { api } from './services/api'
import InsightCard from './InsightCard'

const DISMISSED_KEY = 'rutea-insight-dismissed'
const SHOWN_KEY = 'rutea-insight-shown'
const MAX_DISMISSED = 50
const MAX_PER_SURFACE_PER_SESSION = 2

function readDismissed() {
  try {
    const list = JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]')
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []
  } catch { return [] }
}

// Guardar «No me interesa» en este dispositivo para no volver a mostrarlo aunque el servidor falle.
function rememberDismissed(id) {
  try {
    const next = [...new Set([...readDismissed(), id])].slice(-MAX_DISMISSED)
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
  } catch { /* sin almacenamiento: solo se oculta en esta sesión */ }
}

function readShown() {
  try {
    const map = JSON.parse(sessionStorage.getItem(SHOWN_KEY) || '{}')
    return map && typeof map === 'object' ? map : {}
  } catch { return {} }
}

/**
 * Máximo 1–2 sugerencias por sección y sesión: si la sección ya mostró dos distintas, no muestra más.
 * Devuelve true si el insight puede mostrarse (y lo registra).
 */
function claimSlot(surface, id) {
  const map = readShown()
  const seen = Array.isArray(map[surface]) ? map[surface] : []
  if (seen.includes(id)) return true
  if (seen.length >= MAX_PER_SURFACE_PER_SESSION) return false
  try {
    sessionStorage.setItem(SHOWN_KEY, JSON.stringify({ ...map, [surface]: [...seen, id] }))
  } catch { /* sin almacenamiento: se permite mostrar */ }
  return true
}

/**
 * Contenedor de la inteligencia ambiental: pide al backend el insight de una superficie
 * (el orquestador ya eligió uno) y lo muestra como tarjeta. Si no hay nada que decir, no renderiza nada.
 * onInsight avisa a la vista padre (p. ej. para marcar un lugar en el mapa).
 */
export default function ProactiveNudge({ surface, token, context, onAction, onInsight, variant = 'card' }) {
  const [insight, setInsight] = useState(null)
  const [dismissed, setDismissed] = useState(() => readDismissed())

  // Claves estables: evitan pedir de nuevo si el objeto cambia pero el contenido no.
  const contextKey = useMemo(() => {
    try { return JSON.stringify(context ?? {}) } catch { return '{}' }
  }, [context])
  const dismissedKey = JSON.stringify(dismissed)
  const claimKey = surface === 'agente' && context?.agentId ? `${surface}:${context.agentId}` : surface

  useEffect(() => {
    if (!token || !surface) return undefined
    const controller = new AbortController()
    api('agents/proactive', {
      token,
      method: 'POST',
      signal: controller.signal,
      body: { surface, context: JSON.parse(contextKey), dismissed: JSON.parse(dismissedKey) },
    }).then((res) => {
      if (controller.signal.aborted) return
      const next = res.insight && claimSlot(claimKey, res.insight.id) ? res.insight : null
      setInsight(next)
      onInsight?.(next)
    }).catch(() => {
      if (!controller.signal.aborted) setInsight(null)
    })
    return () => controller.abort()
    // onInsight cambia de identidad en cada render del padre; no debe disparar otra petición.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surface, claimKey, token, contextKey, dismissedKey])

  if (!token || !insight) return null

  return (
    <InsightCard
      insight={insight}
      variant={variant}
      onAction={onAction}
      onDismiss={(item) => {
        rememberDismissed(item.id)
        api('agents/proactive/dismiss', {
          token,
          method: 'POST',
          body: { id: item.id, agenteId: item.agenteId },
        }).catch(() => { /* si falla, el dispositivo ya lo recuerda */ })
        setDismissed(readDismissed())
      }}
    />
  )
}
