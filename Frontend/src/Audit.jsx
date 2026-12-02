import { useEffect, useState } from 'react'
import { api } from './services/api'

export default function Audit({ token }) {
  return <><AgentAudit token={token} /><IntegrationAudit token={token} /></>
}

function AgentAudit({ token }) {
  const [data, setData] = useState({ runs: [], next: null })
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    api('governance/audit/agents', { token, signal: controller.signal }).then(setData)
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message) })
      .finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [token])

  async function more() {
    setBusy(true)
    setError('')
    try {
      const page = await api(`governance/audit/agents?before=${encodeURIComponent(data.next)}`, { token })
      setData({ runs: [...data.runs, ...page.runs], next: page.next })
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  return <section className="panel" aria-labelledby="audit-title">
    <h1 id="audit-title">Bitácora de agentes</h1>
    {busy && <p role="status">Cargando…</p>}
    {error && <p role="alert">{error}</p>}
    {!busy && !error && !data.runs.length && <p>Aún no hay ejecuciones registradas.</p>}
    {Boolean(data.runs.length) && <div className="audit-table">
      <table><thead><tr>{['Fecha', 'Agente', 'Especialista', 'Modelo', 'Finalidad', 'Estado', 'Duración', 'Usuario'].map((label) =>
        <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{data.runs.map((run) => <tr key={run.id}>
          <td>{new Date(run.created_at).toLocaleString('es-CR', { timeZone: 'America/Costa_Rica' })}</td>
          <td>{run.agent_slug}</td>
          <td>{run.specialist_slug ?? '—'}</td>
          <td>{run.model_used ?? '—'}</td>
          <td>{run.purpose ?? '—'}</td>
          <td>{run.status}{run.error_code ? ` (${run.error_code})` : ''}</td>
          <td>{run.duration_ms} ms</td>
          <td>{run.user_id ?? 'Sin identificación'}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    {data.next && <button className="secondary" disabled={busy} onClick={more}>Ver más ejecuciones</button>}
  </section>
}

function IntegrationAudit({ token }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    api('governance/audit/integrations', { token, signal: controller.signal }).then(setData)
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [token])

  async function more() {
    setBusy(true)
    setError('')
    try {
      const page = await api('governance/audit/integrations?before=' + encodeURIComponent(data.next), { token })
      setData({ logs: [...data.logs, ...page.logs], next: page.next })
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  return <section className="panel" aria-labelledby="integration-title">
    <h2 id="integration-title">Bitácora de integraciones</h2>
    {error && <p role="alert">{error}</p>}
    {!error && !data && <p role="status">Cargando…</p>}
    {data?.logs.length === 0 && <p>Aún no hay llamadas registradas.</p>}
    {Boolean(data?.logs.length) && <div className="audit-table"><table>
      <thead><tr>{['Fecha', 'API', 'Endpoint', 'Estado', 'Duración'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{data.logs.map((entry) => <tr key={entry.id}>
        <td>{new Date(entry.fecha).toLocaleString('es-CR', { timeZone: 'America/Costa_Rica' })}</td>
        <td>{entry.api}</td><td>{entry.endpoint}</td><td>{entry.status}</td><td>{entry.ms} ms</td>
      </tr>)}</tbody>
    </table></div>}
    {data?.next && <button className="secondary" onClick={more} disabled={busy}>Ver más llamadas</button>}
  </section>
}
