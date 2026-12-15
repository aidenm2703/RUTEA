import { useEffect, useState } from 'react'
import { BookOpen, CalendarDays, Compass, Coins, Accessibility, Languages, ListChecks, Briefcase, MessageCircle, Route, ShieldCheck, Sparkles, Stamp, Trees } from 'lucide-react'
import { api } from './services/api'
import AgentAssistant from './AgentAssistant'
import ProactiveNudge from './ProactiveNudge'
import { useLiveLocation } from './services/liveLocation'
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

const LOCATION_AWARE_AGENTS = new Set([
  'preguntale', 'itinerario', 'accesibilidad', 'maleta', 'presupuesto',
  'explorador', 'eventos', 'planificador', 'cultura', 'biodiversidad', 'sellos',
])
const PROACTIVE_CARD_AGENTS = new Set([...LOCATION_AWARE_AGENTS, 'moderacion', 'privacidad'])

const FACTS = {
  explorador: 'Costa Rica reúne más del 5 % de la biodiversidad mundial en menos del 0,1 % de la superficie terrestre.',
  eventos: 'La agenda cultural del país incluye ferias comunales y actividades gratuitas organizadas en cada provincia.',
  planificador: 'En Costa Rica, una ruta corta en kilómetros puede tardar más por montaña, lluvia o caminos sinuosos.',
  itinerario: 'Agrupar paradas cercanas por día suele dejar más tiempo para disfrutar y menos para trasladarse.',
  presupuesto: 'El precio oficial de los combustibles cambia con los ajustes publicados por RECOPE.',
  maleta: 'En una misma salida puede haber sol en la costa y lluvia en la montaña: revisa el pronóstico del destino.',
  accesibilidad: 'Las condiciones de acceso pueden cambiar; conviene confirmar directamente con cada sitio antes de viajar.',
  preguntale: 'Cada región tiene historias y detalles locales que no siempre aparecen en las guías generales.',
  biodiversidad: 'Observar fauna a distancia y sin alimentar animales ayuda a proteger sus hábitos naturales.',
  sellos: 'Cada visita registrada en tu pasaporte puede acercarte a nuevos retos y colecciones.',
  recuerdos: 'Tu pasaporte convierte los lugares visitados en una bitácora personal de Costa Rica.',
  cultura: '“Pura vida” puede ser saludo, agradecimiento o una forma de decir que todo está bien.',
  moderacion: 'Una reseña útil cuenta qué ocurrió, cuándo y qué puede esperar otra persona visitante.',
  privacidad: 'Puedes revisar, corregir y borrar los recuerdos que RUTEA guarda con tu consentimiento.',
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
export default function AgentCard({ agentId, token, initialPrompt = null, context = null, compact = false, autoRun = false, onSaveItinerary = null, provinces = [], cantons = [] }) {
  const [greeting, setGreeting] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [open, setOpen] = useState(Boolean(initialPrompt))
  const [proactiveForecast, setProactiveForecast] = useState(null)
  const liveLocation = useLiveLocation()
  const proactiveLocation = LOCATION_AWARE_AGENTS.has(agentId) ? liveLocation.coordinates : null
  const proactiveLatitude = proactiveLocation?.lat
  const proactiveLongitude = proactiveLocation?.lon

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

  useEffect(() => {
    if (!token || agentId !== 'maleta' || proactiveLatitude == null || proactiveLongitude == null) return undefined
    const controller = new AbortController()
    api(`weather?lat=${proactiveLatitude.toFixed(4)}&lon=${proactiveLongitude.toFixed(4)}&days=3`, { token, signal: controller.signal })
      .then(({ forecast }) => {
        const today = forecast?.days?.[0]
        setProactiveForecast(forecast ? {
          currentCelsius: forecast.current?.temperatureCelsius ?? null,
          precipitationMm: forecast.current?.precipitationMm ?? null,
          rainProbability: today?.rainProbability ?? null,
          maxCelsius: today?.maxCelsius ?? null,
        } : null)
      })
      .catch(() => { if (!controller.signal.aborted) setProactiveForecast(null) })
    return () => controller.abort()
  }, [agentId, proactiveLatitude, proactiveLongitude, token])

  if (!token || !greeting) return null

  const Icon = ICONS[agentId] ?? Sparkles
  const agent = catalog?.agents?.find((item) => item.id === agentId) ?? null
  const canChat = Boolean(greeting.chat && agent)
  const hasExplicitLocation = context && (Object.hasOwn(context, 'ubicacionActual') || Object.hasOwn(context, 'location'))
  const sharedCoordinates = LOCATION_AWARE_AGENTS.has(agentId) ? liveLocation.coordinates : null
  const chatContext = context || sharedCoordinates
    ? {
        ...(context ?? {}),
        ...(!hasExplicitLocation && sharedCoordinates ? { ubicacionActual: sharedCoordinates } : {}),
      }
    : null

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
      {FACTS[agentId] && <p className="agent-card-fact"><Sparkles size={14} aria-hidden="true" /> <span><strong>Dato para llevar:</strong> {FACTS[agentId]}</span></p>}
      {greeting.recuerdo && <p className="agent-card-memory"><span aria-hidden="true">✦</span> {greeting.recuerdo}</p>}
      {PROACTIVE_CARD_AGENTS.has(agentId) && (
        <ProactiveNudge
          surface="agente"
          token={token}
          context={{
            agentId,
            ...(agentId === 'maleta' && !context?.provinceSlug && proactiveLocation && proactiveForecast
              ? { forecast: proactiveForecast, area: context?.provinceName ?? null }
              : {}),
          }}
        />
      )}
      {!greeting.memoriaActiva && (
        <p className="agent-card-hint">Activa la memoria en Ajustes si quieres que recuerde tus gustos.</p>
      )}

      {canChat && !open && (
        <button type="button" className="agent-card-chat-btn" onClick={() => setOpen(true)}>
          <MessageCircle size={14} aria-hidden="true" /> ¿Quieres saber más de Costa Rica? Pregúntale a {greeting.nombre}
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
            onSaveItinerary={onSaveItinerary}
            provinces={provinces}
            cantons={cantons}
            context={initialPrompt ? { prompt: initialPrompt, ...(chatContext ?? {}) } : chatContext}
          />
        </div>
      )}
    </article>
  )
}
