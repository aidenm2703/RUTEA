import { useState } from 'react'
import { AlertTriangle, ExternalLink, FileText, LockKeyhole, ShieldCheck, Trash2 } from 'lucide-react'
import { api } from './services/api'

export default function AccountRemoval({ token, onRemoved, mode = 'both' }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmedBox, setConfirmedBox] = useState(false)

  async function remove(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = Object.fromEntries(new FormData(event.currentTarget))
    try {
      await api('governance/account', { token, method: 'DELETE', body })
      onRemoved?.()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  const showPrivacy = mode === 'both' || mode === 'privacy'
  const showDanger = mode === 'both' || mode === 'danger'

  return (
    <section
      className={mode === 'both' ? 'p08-grid' : undefined}
      aria-label="Privacidad, legales y cierre de cuenta P08"
    >
      {/* Tarjeta: Consentimientos, Ley 8968 y enlaces P12 */}
      {showPrivacy && (
        <article className="tn-card">
          <div className="tn-section-head">
            <div>
              <span className="tn-kicker" style={{ marginBottom: 6 }}>
                <ShieldCheck size={13} /> Ley N° 8968 · Custodia P08
              </span>
              <h3 style={{ margin: 0 }}>Consentimientos y Privacidad</h3>
            </div>
            <span className="tn-badge tn-badge-ok">Transparencia activa</span>
          </div>

          <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--rutea-ink-muted)' }}>
            Tus recuerdos, rutas y sellos te pertenecen. RUTEA mantiene tu sesión activa por 3 días en tu navegador y no comercializa tu ubicación ni historial.
          </p>

          <div className="p08-privacy-box">
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <LockKeyhole size={14} /> Protección territorial y datos
            </strong>
            <span>
              Las coordenadas GPS solo se consultan bajo acción directa tuya. Los aportes públicos pasan por moderación humana antes de mostrarse.
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
            <a href="/privacidad.html" className="tn-btn tn-btn-secondary">
              <FileText size={15} /> Política de privacidad <ExternalLink size={13} />
            </a>
            <a href="/terminos.html" className="tn-btn tn-btn-secondary">
              <FileText size={15} /> Términos de uso <ExternalLink size={13} />
            </a>
          </div>
        </article>
      )}

      {/* Tarjeta: Zona Crítica P08 — Cerrar mi bitácora */}
      {showDanger && (
        <article className="tn-card p08-danger-card" aria-label="Zona crítica: eliminar cuenta">
          <div className="tn-section-head" style={{ marginBottom: 10 }}>
            <div>
              <span className="tn-kicker" style={{ background: 'rgba(186,26,26,0.12)', color: '#93000A', marginBottom: 6 }}>
                <AlertTriangle size={13} /> Zona Crítica · P08
              </span>
              <h3 style={{ margin: 0, color: '#781313' }}>Cerrar mi bitácora</h3>
            </div>
          </div>

          <div className="p08-consequences">
            <strong>Acción permanente:</strong> al confirmar se eliminan tu cuenta, visitas, sellos obtenidos, favoritos y opiniones registradas.
          </div>

          <details>
            <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#93000A', marginBottom: 12 }}>
              Desplegar formulario de eliminación definitiva
            </summary>

            <form onSubmit={remove} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label className="tn-field">
                Contraseña actual
                <input name="password" type="password" required autoComplete="current-password" />
              </label>
              <label className="tn-field">
                Escribe ELIMINAR para confirmar
                <input name="confirmation" required pattern="ELIMINAR" autoComplete="off" placeholder="ELIMINAR" />
              </label>
              <label className="p07-packing-item" style={{ background: '#FFFDF8' }}>
                <input
                  type="checkbox"
                  checked={confirmedBox}
                  onChange={(e) => setConfirmedBox(e.target.checked)}
                  required
                />
                <span style={{ fontSize: '0.84rem' }}>Comprendo que la eliminación de la cuenta es irreversible.</span>
              </label>
              <button
                type="submit"
                className="tn-btn"
                style={{
                  background: '#BA1A1A',
                  color: '#FFF9F0',
                  marginTop: 4,
                }}
                disabled={busy || !confirmedBox}
              >
                <Trash2 size={15} />
                {busy ? 'Eliminando…' : 'Eliminar cuenta definitivamente'}
              </button>
            </form>

            {error && (
              <p role="alert" className="tn-status-toast is-error" style={{ marginTop: 10 }}>
                {error}
              </p>
            )}
          </details>
        </article>
      )}
    </section>
  )
}
