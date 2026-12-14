import { useEffect, useState } from 'react'
import { Brain, Download, Edit3, Pin, Trash2 } from 'lucide-react'
import RuteaLoader from './RuteaLoader'
import { api } from './services/api'

const KIND_LABELS = {
  preference: 'Preferencias',
  interest: 'Intereses',
  trip: 'Viajes',
  fact: 'Datos útiles',
  summary: 'Resúmenes',
}

export default function AgentMemoryPanel({ token }) {
  const [settings, setSettings] = useState(null)
  const [memories, setMemories] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [editValue, setEditValue] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return undefined
    const controller = new AbortController()
    Promise.all([
      api('agents/memory/settings', { token, signal: controller.signal }),
      api('agents/memories', { token, signal: controller.signal }),
    ]).then(([sRes, mRes]) => {
      if (controller.signal.aborted) return
      setSettings(sRes.settings)
      setMemories(mRes.memories ?? [])
      setLoading(false)
    }).catch((err) => {
      if (!controller.signal.aborted) {
        setError(err.message)
        setLoading(false)
      }
    })
    return () => controller.abort()
  }, [token])

  async function updateSettings(patch) {
    setError('')
    setNotice('')
    try {
      const res = await api('agents/memory/settings', {
        token,
        method: 'PUT',
        body: patch,
      })
      setSettings(res.settings)
      setNotice('Configuración de memoria actualizada.')
    } catch (err) {
      setError(err.message)
    }
  }

  async function saveEdit(memId) {
    if (editValue.trim().length < 2) return
    setError('')
    try {
      const res = await api(`agents/memories/${memId}`, {
        token,
        method: 'PATCH',
        body: { value: editValue.trim() },
      })
      setMemories((prev) => prev.map((m) => (m.id === memId ? res.memory : m)))
      setEditingId(null)
      setNotice('Recuerdo actualizado.')
    } catch (err) {
      setError(err.message)
    }
  }

  async function togglePin(mem) {
    try {
      const res = await api(`agents/memories/${mem.id}`, {
        token,
        method: 'PATCH',
        body: { pinned: !mem.pinned },
      })
      setMemories((prev) => prev.map((m) => (m.id === mem.id ? res.memory : m)))
    } catch (err) {
      setError(err.message)
    }
  }

  async function deleteOne(memId) {
    try {
      await api(`agents/memories/${memId}`, { token, method: 'DELETE' })
      setMemories((prev) => prev.filter((m) => m.id !== memId))
      setNotice('Recuerdo eliminado.')
    } catch (err) {
      setError(err.message)
    }
  }

  async function clearAll() {
    if (!window.confirm('¿Seguro que quieres borrar toda tu memoria y conversaciones de agentes?')) return
    try {
      await api('agents/memories?confirm=true', { token, method: 'DELETE', body: { confirm: true } })
      setMemories([])
      setNotice('Toda tu memoria de agentes fue eliminada.')
    } catch (err) {
      setError(err.message)
    }
  }

  async function downloadExport() {
    try {
      const data = await api('agents/memory/export', { token })
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'rutea-memoria-agentes.json'
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading) return <RuteaLoader variant="inline" title="Cargando memoria de agentes…" />

  const grouped = memories.reduce((acc, mem) => {
    const k = mem.kind || 'fact'
    if (!acc[k]) acc[k] = []
    acc[k].push(mem)
    return acc
  }, {})

  return (
    <article className="sp-prefs-box" style={{ gridColumn: '1 / -1' }} aria-label="Lo que RUTEA recuerda de ti">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
        <h3><Brain size={17} aria-hidden="true" /> Lo que RUTEA recuerda de ti</h3>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="sp-btn-outline" onClick={downloadExport}>
            <Download size={14} aria-hidden="true" /> Descargar mis datos
          </button>
          <button type="button" className="sp-btn-outline" onClick={clearAll}>
            <Trash2 size={14} aria-hidden="true" /> Borrar toda mi memoria
          </button>
        </div>
      </div>

      {notice && <p className="field-note" role="status">{notice}</p>}
      {error && <p className="field-note" role="alert">{error}</p>}

      <div className="sp-prefs-row" style={{ marginTop: '6px' }}>
        <label className="sp-prefs-toggle">
          <input
            type="checkbox"
            checked={settings?.agent_memory_enabled === true}
            onChange={(e) => updateSettings({ enabled: e.target.checked })}
          />
          <span>Recordar mis preferencias y conversaciones entre sesiones</span>
        </label>
        <label className="sp-prefs-toggle">
          <input
            type="checkbox"
            checked={settings?.agent_greeting_enabled !== false}
            onChange={(e) => updateSettings({ greetingEnabled: e.target.checked })}
          />
          <span>Saludarme por mi nombre al iniciar conversación</span>
        </label>
      </div>

      <div className="sp-prefs-row">
        <label>
          Retención del historial de mensajes
          <select
            value={settings?.agent_history_retention_days ?? 180}
            onChange={(e) => updateSettings({ retentionDays: Number(e.target.value) })}
          >
            <option value={30}>30 días</option>
            <option value={90}>90 días</option>
            <option value={180}>180 días</option>
            <option value={365}>365 días</option>
          </select>
        </label>
      </div>

      {memories.length === 0 ? (
        <p className="sp-prefs-desc" style={{ marginTop: '6px' }}>
          Todavía no hay recuerdos guardados. Puedes activar la memoria arriba y conversar con cualquier agente de viaje.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '12px', marginTop: '8px' }}>
          {Object.entries(grouped).map(([kind, items]) => (
            <div key={kind}>
              <strong style={{ fontSize: '0.8rem', color: 'var(--rutea-forest)', textTransform: 'uppercase' }}>
                {KIND_LABELS[kind] || kind}
              </strong>
              <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 0', display: 'grid', gap: '6px' }}>
                {items.map((mem) => (
                  <li
                    key={mem.id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      background: 'rgba(252, 242, 228, 0.7)',
                      border: '1px solid rgba(193, 201, 190, 0.5)',
                    }}
                  >
                    {editingId === mem.id ? (
                      <div style={{ display: 'flex', gap: '6px', flex: 1 }}>
                        <input
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          style={{ flex: 1, padding: '4px 8px', borderRadius: '6px' }}
                        />
                        <button type="button" className="sp-btn-primary" onClick={() => saveEdit(mem.id)}>Guardar</button>
                        <button type="button" className="sp-btn-outline" onClick={() => setEditingId(null)}>Cancelar</button>
                      </div>
                    ) : (
                      <span>{mem.value}</span>
                    )}
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="sp-btn-outline"
                        aria-label={mem.pinned ? 'Desfijar recuerdo' : 'Fijar recuerdo'}
                        title={mem.pinned ? 'Fijado' : 'Fijar'}
                        onClick={() => togglePin(mem)}
                      >
                        <Pin size={13} aria-hidden="true" /> {mem.pinned ? 'Fijo' : 'Fijar'}
                      </button>
                      <button
                        type="button"
                        className="sp-btn-outline"
                        aria-label="Editar recuerdo"
                        onClick={() => { setEditingId(mem.id); setEditValue(mem.value) }}
                      >
                        <Edit3 size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="sp-btn-outline"
                        aria-label="Borrar recuerdo"
                        onClick={() => deleteOne(mem.id)}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </article>
  )
}
