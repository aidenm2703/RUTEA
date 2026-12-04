import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, Bot, CheckCircle2, Clock, RefreshCw, Server } from 'lucide-react'
import { api } from './services/api'

const API_LABELS = {
  gemini: 'Gemini AI (Agentes y triaje)',
  hacienda: 'BCCR / Hacienda (Tipo de cambio)',
  openMeteo: 'Open-Meteo (Pronóstico climático)',
  openMeteoAirQuality: 'Open-Meteo (Calidad de aire y UV)',
  recope: 'RECOPE (Tarifas oficiales combustible)',
  mcj: 'MCJ (Agenda cultural oficial CR)',
  bomberos: 'Bomberos CR (Avisos y seguridad)',
  inaturalist: 'iNaturalist (Ciencia ciudadana)',
  gbif: 'GBIF (Registros biológicos)',
  wikidata: 'Wikidata (Patrimonio cultural)',
  overpass: 'Overpass / OSM (Accesibilidad)',
  ebird: 'eBird Cornell (Avifauna)',
  openRouteService: 'OpenRouteService (Trazado de rutas)',
  openTripMap: 'OpenTripMap (Puntos cercanos)',
  mapTiler: 'MapTiler (Cartografía base)',
  googlePlaces: 'Google Places (Referencia oficial)',
  googleRoutes: 'Google Routes (Tiempos por carretera)',
  ticketmaster: 'Ticketmaster Discovery',
  flickr: 'Flickr (Archivo fotográfico)',
  brevoSmtp: 'Brevo SMTP (Correo transaccional)',
}

export default function Audit({ token }) {
  const [apisStatus, setApisStatus] = useState(null)
  const [agentRuns, setAgentRuns] = useState([])
  const [agentNext, setAgentNext] = useState(null)
  const [integrationLogs, setIntegrationLogs] = useState([])
  const [logNext, setLogNext] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const loadInitial = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const [statusRes, runsRes, logsRes] = await Promise.all([
        api('explore/status', { token }),
        api('governance/audit/agents', { token }),
        api('governance/audit/integrations', { token }),
      ])
      setApisStatus(statusRes?.apis ?? {})
      setAgentRuns(runsRes?.runs ?? [])
      setAgentNext(runsRes?.next ?? null)
      setIntegrationLogs(logsRes?.logs ?? [])
      setLogNext(logsRes?.next ?? null)
    } catch (err) {
      setError(err.message || 'No se pudo cargar la bitácora de auditoría.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    Promise.all([
      api('explore/status', { token }),
      api('governance/audit/agents', { token }),
      api('governance/audit/integrations', { token }),
    ])
      .then(([statusRes, runsRes, logsRes]) => {
        if (cancelled) return
        setApisStatus(statusRes?.apis ?? {})
        setAgentRuns(runsRes?.runs ?? [])
        setAgentNext(runsRes?.next ?? null)
        setIntegrationLogs(logsRes?.logs ?? [])
        setLogNext(logsRes?.next ?? null)
        setError('')
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la bitácora de auditoría.')
      })
    return () => { cancelled = true }
  }, [token])

  async function loadMoreAgents() {
    if (!token || !agentNext) return
    try {
      const res = await api(`governance/audit/agents?before=${encodeURIComponent(agentNext)}`, { token })
      setAgentRuns((prev) => [...prev, ...(res?.runs ?? [])])
      setAgentNext(res?.next ?? null)
    } catch (err) {
      setError(err.message || 'Error al paginar ejecuciones de agentes.')
    }
  }

  async function loadMoreLogs() {
    if (!token || !logNext) return
    try {
      const res = await api(`governance/audit/integrations?before=${encodeURIComponent(logNext)}`, { token })
      setIntegrationLogs((prev) => [...prev, ...(res?.logs ?? [])])
      setLogNext(res?.next ?? null)
    } catch (err) {
      setError(err.message || 'Error al paginar bitácora de integraciones.')
    }
  }

  const metrics = useMemo(() => {
    const entries = Object.entries(apisStatus ?? {})
    const activeApis = entries.filter(([, v]) => v?.configured).length
    const okRuns = agentRuns.filter((r) => r.status === 'ok').length
    const avgLogMs = integrationLogs.length
      ? Math.round(integrationLogs.reduce((acc, row) => acc + Number(row.ms || 0), 0) / integrationLogs.length)
      : 0
    return {
      totalApis: entries.length,
      activeApis,
      runsCount: agentRuns.length,
      okPct: agentRuns.length ? Math.round((okRuns / agentRuns.length) * 100) : 100,
      logsCount: integrationLogs.length,
      avgLogMs,
    }
  }, [apisStatus, agentRuns, integrationLogs])

  return (
    <section className="tn-page" aria-label="Centro de administración y auditoría P10">
      <header className="tn-masthead">
        <div className="tn-masthead-copy">
          <div className="tn-kicker-row">
            <span className="tn-kicker"><Activity size={13} /> Centro de Administración · P10</span>
            <span className="tn-folio-tag">SINCRONIZADO · TRAZABILIDAD INMUTABLE</span>
          </div>
          <h2>Auditoría y estado de APIs externas</h2>
          <p>
            Supervisión en vivo de las integraciones públicas y comerciales, ejecuciones de agentes Gemini y latencias registradas en PostgreSQL.
          </p>
        </div>

        <div className="tn-masthead-actions">
          <button type="button" className="tn-btn tn-btn-secondary" onClick={loadInitial} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'rutea-spin-fast' : ''} /> {loading ? 'Consultando…' : 'Refrescar panel'}
          </button>
        </div>
      </header>

      {error && <div className="tn-status-toast is-error">{error}</div>}

      {/* 6 KPIs P10 */}
      <div className="aud-kpi-grid">
        <article className="mod-kpi-folio">
          <small>APIS ACTIVAS</small>
          <strong>{metrics.activeApis}/{metrics.totalApis || 20}</strong>
          <span>Conectores listos</span>
        </article>
        <article className="mod-kpi-folio">
          <small>EJECUCIONES IA</small>
          <strong>{metrics.runsCount}</strong>
          <span>Trazas en página</span>
        </article>
        <article className="mod-kpi-folio">
          <small>ÉXITO AGENTES</small>
          <strong>{metrics.okPct}%</strong>
          <span>Respuestas válidas</span>
        </article>
        <article className="mod-kpi-folio">
          <small>LLAMADAS EXTERNAS</small>
          <strong>{metrics.logsCount}</strong>
          <span>Bitácora HTTP</span>
        </article>
        <article className="mod-kpi-folio">
          <small>LATENCIA MEDIA</small>
          <strong>{metrics.avgLogMs} ms</strong>
          <span>Integraciones API</span>
        </article>
        <article className="mod-kpi-folio">
          <small>NODO AUDITORÍA</small>
          <strong>Activo</strong>
          <span>Sin alteración</span>
        </article>
      </div>

      {/* Matriz de 20 APIs */}
      <section className="tn-card" aria-label="Matriz de estado de APIs">
        <div className="tn-section-head">
          <h3><Server size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Matriz de integraciones (20 servicios)</h3>
          <span className="tn-badge tn-badge-ok">
            <CheckCircle2 size={13} /> {metrics.activeApis} operativas
          </span>
        </div>

        <div className="aud-api-matrix">
          {Object.entries(API_LABELS).map(([key, label]) => {
            const info = apisStatus?.[key]
            const ok = Boolean(info?.configured)
            return (
              <article key={key} className={`aud-api-tile ${ok ? 'is-ok' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className={`tn-badge ${ok ? 'tn-badge-ok' : 'tn-badge-earth'}`}>
                    {ok ? 'Activa' : 'Clave opcional'}
                  </span>
                  {key === 'gemini' && info?.credentialsCount > 0 && (
                    <span className="tn-badge tn-badge-lagoon">{info.credentialsCount} cred.</span>
                  )}
                </div>
                <strong>{label}</strong>
                <span>{key}</span>
              </article>
            )
          })}
        </div>
      </section>

      {/* Tabla Bitácora Agentes IA */}
      <section className="tn-card" aria-label="Bitácora de agentes Gemini">
        <div className="tn-section-head">
          <h3><Bot size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Bitácora de ejecuciones IA (`ai_agent_runs`)</h3>
          <span className="tn-badge tn-badge-lagoon">{agentRuns.length} fila(s)</span>
        </div>

        <div className="aud-table-wrap">
          <table className="aud-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Agente / Especialista</th>
                <th>Modelo</th>
                <th>Estado</th>
                <th>Tokens</th>
                <th>Duración</th>
              </tr>
            </thead>
            <tbody>
              {agentRuns.length === 0 ? (
                <tr><td colSpan={6}>Sin ejecuciones registradas todavía.</td></tr>
              ) : agentRuns.map((run) => (
                <tr key={run.id}>
                  <td>{String(run.created_at || '').slice(0, 19).replace('T', ' ')}</td>
                  <td>
                    <strong>{run.agent_slug}</strong>
                    {run.specialist_slug && <div style={{ fontSize: '0.76rem' }}>→ {run.specialist_slug}</div>}
                    {run.purpose && <div style={{ fontSize: '0.74rem', opacity: 0.72 }}>{run.purpose}</div>}
                  </td>
                  <td>{run.model_used || 'gemini'}</td>
                  <td>
                    <span className={`tn-badge ${run.status === 'ok' ? 'tn-badge-ok' : 'tn-badge-warn'}`}>
                      {run.status}
                    </span>
                    {run.error_code && <div style={{ fontSize: '0.74rem' }}>{run.error_code}</div>}
                  </td>
                  <td>
                    {run.prompt_tokens != null || run.output_tokens != null
                      ? `${run.prompt_tokens ?? 0} / ${run.output_tokens ?? 0}`
                      : '—'}
                  </td>
                  <td>{run.duration_ms ?? 0} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {agentNext && (
          <div style={{ marginTop: 12 }}>
            <button type="button" className="tn-btn tn-btn-secondary" onClick={loadMoreAgents}>
              Cargar ejecuciones anteriores
            </button>
          </div>
        )}
      </section>

      {/* Tabla Bitácora Integraciones HTTP */}
      <section className="tn-card" aria-label="Bitácora de llamadas externas">
        <div className="tn-section-head">
          <h3><Clock size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />Bitácora de integraciones (`integration_logs`)</h3>
          <span className="tn-badge tn-badge-ok">{integrationLogs.length} llamada(s)</span>
        </div>

        <div className="aud-table-wrap">
          <table className="aud-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>API</th>
                <th>Endpoint</th>
                <th>Estado HTTP</th>
                <th>Latencia</th>
              </tr>
            </thead>
            <tbody>
              {integrationLogs.length === 0 ? (
                <tr><td colSpan={5}>Sin trazas de integraciones aún.</td></tr>
              ) : integrationLogs.map((log) => (
                <tr key={log.id}>
                  <td>{String(log.fecha || '').slice(0, 19).replace('T', ' ')}</td>
                  <td><strong>{log.api}</strong></td>
                  <td style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace', fontSize: '0.78rem' }}>{log.endpoint}</td>
                  <td>
                    <span className={`tn-badge ${Number(log.status) >= 200 && Number(log.status) < 400 ? 'tn-badge-ok' : 'tn-badge-warn'}`}>
                      {log.status}
                    </span>
                  </td>
                  <td>{log.ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {logNext && (
          <div style={{ marginTop: 12 }}>
            <button type="button" className="tn-btn tn-btn-secondary" onClick={loadMoreLogs}>
              Cargar registros anteriores
            </button>
          </div>
        )}
      </section>
    </section>
  )
}
