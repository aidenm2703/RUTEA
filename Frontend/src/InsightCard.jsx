import { ArrowRight, Bot, X } from 'lucide-react'
import './InsightCard.css'

const AGENT_NAMES = {
  orquestador: 'Orquestador',
  explorador: 'Explorador',
  eventos: 'Eventos y Experiencias',
  planificador: 'Planificador',
  sellos: 'Sellos',
  preguntale: 'Pregúntale',
  itinerario: 'Itinerario',
  accesibilidad: 'Accesibilidad',
  maleta: 'Maleta',
  presupuesto: 'Presupuesto',
  recuerdos: 'Recuerdos',
  biodiversidad: 'Biodiversidad',
}

/**
 * Tarjeta de un insight: el agente dice algo útil y explica por qué, sin que la persona haya escrito.
 * variant="banner" la muestra a todo el ancho (p. ej. al inicio de una sección).
 * onAction y onDismiss son opcionales: sin onAction no se muestra el botón de acción.
 */
export default function InsightCard({ insight, variant = 'card', onAction, onDismiss }) {
  if (!insight) return null
  const agentName = AGENT_NAMES[insight.agenteId] ?? 'RUTEA'
  const hasAction = Boolean(onAction && insight.accion?.etiqueta)

  return (
    <aside
      className={`insight-card insight-card--${variant}`}
      aria-label={`Sugerencia del agente ${agentName}`}
      aria-live="polite"
    >
      <Bot size={18} aria-hidden="true" className="insight-card-icon" />
      <div className="insight-card-body">
        <small className="insight-card-agent">Agente {agentName}</small>
        <strong className="insight-card-title">{insight.titulo}</strong>
        {insight.mensaje && <p className="insight-card-message">{insight.mensaje}</p>}
        {insight.porqueTeLoDigo && (
          <p className="insight-card-why"><span>Por qué te lo digo:</span> {insight.porqueTeLoDigo}</p>
        )}
        {hasAction && (
          <button type="button" className="insight-card-action" onClick={() => onAction(insight.accion, insight)}>
            {insight.accion.etiqueta} <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          className="insight-card-dismiss"
          aria-label="No me interesa"
          title="No me interesa"
          onClick={() => onDismiss(insight)}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </aside>
  )
}

export function InsightBanner(props) {
  return <InsightCard {...props} variant="banner" />
}
