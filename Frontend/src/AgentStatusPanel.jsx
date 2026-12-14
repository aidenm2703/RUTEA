import { useEffect, useState } from 'react'
import { Bot } from 'lucide-react'
import { api } from './services/api'
import './AgentStatusPanel.css'

const SECTION_LABELS = {
  explorar: 'Adónde ir',
  mapa: 'Mapa',
  lugar: 'Ficha de lugar',
  viaje: 'Mis viajes',
  pasaporte: 'Pasaporte',
  sellos: 'Sellos',
  comunidad: 'Comunidad',
  notificaciones: 'Notificaciones',
  biodiversidad: 'Biodiversidad',
  resumen: 'Resumen anual',
  glosario: 'Glosario',
}

/**
 * Panel de estado de los agentes: qué sección cubre cada uno, si está activo y qué descubrió por última vez.
 * El chat queda como recurso secundario dentro de la vista de Agentes.
 */
export default function AgentStatusPanel({ token }) {
  const [state, setState] = useState({ agents: [], loading: true })

  useEffect(() => {
    if (!token) return undefined
    const controller = new AbortController()
    api('agents/status', { token, signal: controller.signal })
      .then((res) => setState({ agents: res.agents ?? [], loading: false }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ agents: [], loading: false })
      })
    return () => controller.abort()
  }, [token])

  if (!token || (!state.loading && state.agents.length === 0)) return null

  const orchestrator = state.agents.find((a) => a.id === 'orquestador')
  const specialists = state.agents.filter((a) => a.id !== 'orquestador')

  return (
    <section className="agent-status-panel" aria-labelledby="agent-status-title">
      <header className="agent-status-head">
        <h2 id="agent-status-title">Agentes activos</h2>
        <p>Observan tu contexto y te avisan solo cuando tienen algo útil. Pregúntales más desde cada tarjeta.</p>
      </header>

      {orchestrator && (
        <p className="agent-status-orchestrator">
          <Bot size={14} aria-hidden="true" /> <strong>{orchestrator.nombre}:</strong> {orchestrator.descripcion}
        </p>
      )}

      <ul className="agent-status-grid">
        {specialists.map((agent) => (
          <li key={agent.id} className={`agent-status-card${agent.activo ? ' is-active' : ''}`}>
            <div className="agent-status-card-head">
              <span className="agent-status-dot" aria-hidden="true" />
              <strong>{agent.nombre}</strong>
            </div>
            <small>{agent.secciones.map((s) => SECTION_LABELS[s] ?? s).join(' · ')}</small>
            <p>{agent.descripcion}</p>
            {agent.ultimoHallazgo
              ? <p className="agent-status-finding"><span>Último hallazgo:</span> {agent.ultimoHallazgo}</p>
              : <p className="agent-status-finding is-idle">Sin hallazgos recientes.</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
