import { useEffect, useState } from 'react'
import { api } from './services/api'

export default function Audit({ token }) {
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
      <table><thead><tr>{['Fecha', 'Agente', 'Estado', 'Duración', 'Usuario'].map((label) =>
        <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{data.runs.map((run) => <tr key={run.id}>
          <td>{new Date(run.created_at).toLocaleString('es-CR', { timeZone: 'America/Costa_Rica' })}</td>
          <td>{run.agent_slug}</td><td>{run.status}</td><td>{run.duration_ms} ms</td>
          <td>{run.user_id ?? 'Sin identificación'}</td>
        </tr>)}</tbody>
      </table>
    </div>}
    {data.next && <button className="secondary" disabled={busy} onClick={more}>Ver más ejecuciones</button>}
  </section>
}
