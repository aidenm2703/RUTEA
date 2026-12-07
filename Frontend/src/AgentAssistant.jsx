import { useEffect, useMemo, useState } from 'react'
import { Bot, ChevronDown, LoaderCircle, MessageCircle, Send, X } from 'lucide-react'
import { api } from './services/api'
import './AgentAssistant.css'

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

export default function AgentAssistant({ agentId, token, context = {}, title, compact = false, floating = false, role }) {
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
