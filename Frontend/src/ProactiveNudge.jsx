import { useEffect, useMemo, useState } from 'react'
import { api } from './services/api'
import InsightCard from './InsightCard'

const DISMISSED_KEY = 'rutea-insight-dismissed'
const MAX_DISMISSED = 50

function readDismissed() {
  try {
    const list = JSON.parse(localStorage.getItem(DISMISSED_KEY) || '[]')
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []
  } catch { return [] }
}

// Guardar «No me interesa» en este dispositivo: el orquestador deja de proponer ese insight.
function rememberDismissed(id) {
  try {
    const next = [...new Set([...readDismissed(), id])].slice(-MAX_DISMISSED)
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
  } catch { /* sin almacenamiento: solo se oculta en esta sesión */ }
}

/**
 * Contenedor de la inteligencia ambiental: pide al backend el insight de una superficie
 * (el orquestador ya eligió uno) y lo muestra como tarjeta. Si no hay nada que decir, no renderiza nada.
 * El contexto de la pantalla se pasa como prop; las superficies 'explorar' y 'sellos' no lo necesitan.
 */
export default function ProactiveNudge({ surface, token, context, onAction, variant = 'card' }) {
  const [insight, setInsight] = useState(null)
  const [dismissed, setDismissed] = useState(() => readDismissed())

  // Claves estables: evitan pedir de nuevo si el objeto cambia pero el contenido no.
  const contextKey = useMemo(() => {
    try { return JSON.stringify(context ?? {}) } catch { return '{}' }
  }, [context])
  const dismissedKey = JSON.stringify(dismissed)

  useEffect(() => {
    if (!token || !surface) return undefined
    const controller = new AbortController()
    api('agents/proactive', {
      token,
      method: 'POST',
      signal: controller.signal,
      body: { surface, context: JSON.parse(contextKey), dismissed: JSON.parse(dismissedKey) },
    }).then((res) => {
      if (!controller.signal.aborted) setInsight(res.insight ?? null)
    }).catch(() => {
      if (!controller.signal.aborted) setInsight(null)
    })
    return () => controller.abort()
  }, [surface, token, contextKey, dismissedKey])

  if (!token || !insight) return null

  return (
    <InsightCard
      insight={insight}
      variant={variant}
      onAction={onAction}
      onDismiss={(item) => {
        rememberDismissed(item.id)
        setDismissed(readDismissed())
      }}
    />
  )
}
