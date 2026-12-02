import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  LockOpen,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'
import { playSound, prepareSound } from './services/sounds'

export default function Account({ onLogin, register, setRegister }) {
  const [recovering, setRecovering] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [passwordDraft, setPasswordDraft] = useState('')

  const activeTab = recovering ? 'recover' : register ? 'register' : 'login'

  function switchTab(next) {
    setFeedback({ type: '', text: '' })
    setShowPassword(false)
    setPasswordDraft('')
    if (next === 'recover') {
      setRecovering(true)
    } else {
      setRecovering(false)
      setRegister(next === 'register')
    }
  }

  async function submitAuth(event) {
    event.preventDefault()
    if (!register) prepareSound()
    const form = new FormData(event.currentTarget)
    const { displayName, email, password } = Object.fromEntries(form)
    setBusy(true)
    setFeedback({ type: '', text: '' })
    try {
      if (register) {
        const { verificationRequired, message } = await api('auth/register', {
          method: 'POST',
          body: { displayName, email, password, acceptTerms: form.has('acceptTerms') },
        })
        setFeedback({
          type: 'success',
          text:
            message ||
            (verificationRequired
              ? 'Cuenta creada. Revisa tu correo para activarla.'
              : 'Cuenta creada. Ya puedes iniciar sesión.'),
        })
        setRegister(false)
        setPasswordDraft('')
      } else {
        const { accessToken } = await api('auth/login', { method: 'POST', body: { email, password } })
        playSound('login')
        onLogin(accessToken)
      }
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          register && error.status === 404
            ? 'El registro de cuentas está deshabilitado en este entorno.'
            : error.message,
      })
    } finally {
      setBusy(false)
    }
  }

  async function submitRecovery(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setFeedback({ type: '', text: '' })
    try {
      await api(body.purpose === 'reset' ? 'auth/forgot' : 'auth/verify/resend', {
        method: 'POST',
        body,
      })
      setFeedback({
        type: 'success',
        text: 'Si corresponde, recibirás un enlace en tu correo en los próximos minutos.',
      })
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setBusy(false)
    }
  }

  const passwordStrong = passwordDraft.length >= 12

  return (
    <div className="auth-binder">
      <div className="auth-binder-spine" aria-hidden="true">
        {Array.from({ length: 7 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>

      {/* Columna izquierda: Libreta interactiva de acceso (P02) */}
      <section className="auth-ledger" aria-label="Acceso a RUTEA">
        <div className="auth-ledger-top">
          <span className="auth-ledger-tag">
            <Fingerprint size={16} aria-hidden="true" />
            Entrada de Explorador · Edición 2026
          </span>
          <span className="auth-folio-pill">
            <span className="live-dot" aria-hidden="true" />
            SINAC #CR-882
          </span>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Tipo de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'login'}
            className={activeTab === 'login' ? 'is-active' : ''}
            onClick={() => switchTab('login')}
          >
            <LockOpen size={15} aria-hidden="true" />
            <span>Iniciar sesión</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'register'}
            className={activeTab === 'register' ? 'is-active' : ''}
            onClick={() => switchTab('register')}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Crear libreta</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'recover'}
            className={activeTab === 'recover' ? 'is-active' : ''}
            onClick={() => switchTab('recover')}
          >
            <KeyRound size={15} aria-hidden="true" />
            <span>Recuperar</span>
          </button>
        </div>

        <div className="auth-panel-stage" key={activeTab}>
          {activeTab === 'login' && (
            <>
              <div className="auth-heading">
                <span className="handwriting-note">Bitácora de Expediciones</span>
                <h2>Vuelve a tu bitácora</h2>
                <p>Ingresa tus credenciales para explorar destinos, consultar agentes y registrar tus visitas.</p>
              </div>
              <form className="auth-form" onSubmit={submitAuth}>
                <label className="auth-field">
                  <span>Correo electrónico</span>
                  <div className="input-with-icon">
                    <Mail size={17} aria-hidden="true" />
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="explorador@rutea.cr"
                      required
                      maxLength={254}
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span className="auth-field-row">
                    <span>Contraseña</span>
                    <button
                      type="button"
                      className="auth-link-btn"
                      onClick={() => switchTab('recover')}
                    >
                      ¿Olvidaste tu clave?
                    </button>
                  </span>
                  <div className="input-with-icon">
                    <Lock size={17} aria-hidden="true" />
                    <input
                      key="existing-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Tu contraseña"
                      required
                    />
                    <button
                      type="button"
                      className="input-eye-btn"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <button className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? 'Abriendo bitácora…' : 'Entrar a mi bitácora'}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>
            </>
          )}

          {activeTab === 'register' && (
            <>
              <div className="auth-heading">
                <span className="handwriting-note">Nueva Libreta de Campo</span>
                <h2>Crea tu pasaporte RUTEA</h2>
                <p>Guarda favoritos, registra sellos por provincia y planea recorridos por todo el país.</p>
              </div>
              <form className="auth-form" onSubmit={submitAuth}>
                <label className="auth-field">
                  <span>Nombre o apodo de explorador</span>
                  <div className="input-with-icon">
                    <User size={17} aria-hidden="true" />
                    <input
                      name="displayName"
                      autoComplete="name"
                      placeholder="Ej. Bianca Mora"
                      required
                      maxLength={80}
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span>Correo electrónico</span>
                  <div className="input-with-icon">
                    <Mail size={17} aria-hidden="true" />
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="tu.nombre@correo.cr"
                      required
                      maxLength={254}
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span>Contraseña segura</span>
                  <div className="input-with-icon">
                    <Lock size={17} aria-hidden="true" />
                    <input
                      key="new-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Mínimo 12 caracteres"
                      required
                      minLength={12}
                      value={passwordDraft}
                      onChange={(event) => setPasswordDraft(event.target.value)}
                    />
                    <button
                      type="button"
                      className="input-eye-btn"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <div className="password-meter" aria-live="polite">
                    <div className="password-meter-track">
                      <span
                        className={passwordStrong ? 'is-strong' : ''}
                        style={{ width: `${Math.min(100, (passwordDraft.length / 12) * 100)}%` }}
                      />
                    </div>
                    <small className={passwordStrong ? 'is-strong' : ''}>
                      {passwordStrong
                        ? 'Longitud segura alcanzada (12+ caracteres)'
                        : `Usa al menos 12 caracteres (${passwordDraft.length}/12)`}
                    </small>
                  </div>
                </label>

                <label className="auth-checkbox">
                  <input type="checkbox" name="acceptTerms" required />
                  <span>
                    Acepto los{' '}
                    <a href="/terminos.html" target="_blank" rel="noopener noreferrer">
                      términos de uso
                    </a>{' '}
                    y la{' '}
                    <a href="/privacidad.html" target="_blank" rel="noopener noreferrer">
                      política de privacidad (Ley 8968)
                    </a>
                    .
                  </span>
                </label>

                <button className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? 'Creando libreta…' : 'Crear mi cuenta'}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>
            </>
          )}

          {activeTab === 'recover' && (
            <>
              <div className="auth-heading">
                <span className="handwriting-note">Asistencia en el Sendero</span>
                <h2>Recuperar acceso</h2>
                <p>Te enviaremos un enlace seguro para restablecer tu contraseña o reenviar tu verificación.</p>
              </div>
              <form className="auth-form" onSubmit={submitRecovery}>
                <label className="auth-field">
                  <span>Correo electrónico registrado</span>
                  <div className="input-with-icon">
                    <Mail size={17} aria-hidden="true" />
                    <input
                      name="email"
                      type="email"
                      placeholder="tu.nombre@correo.cr"
                      required
                      maxLength={254}
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span>¿Qué necesitas hacer?</span>
                  <select name="purpose" defaultValue="reset">
                    <option value="reset">Recuperar contraseña</option>
                    <option value="verify">Reenviar correo de verificación</option>
                  </select>
                </label>

                <button className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? 'Enviando enlace…' : 'Enviar enlace al correo'}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>
            </>
          )}

          {feedback.text && (
            <div
              className={`auth-feedback ${feedback.type === 'error' ? 'is-error' : 'is-success'}`}
              role={feedback.type === 'error' ? 'alert' : 'status'}
            >
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{feedback.text}</span>
            </div>
          )}
        </div>
      </section>

      {/* Columna derecha: Postal y beneficios con Glassmorphism */}
      <aside className="auth-showcase" aria-label="Beneficios de tu cuenta RUTEA">
        <div className="auth-showcase-bg">
          <img src={photos.beach.src} alt={photos.beach.title} loading="lazy" />
        </div>
        <div className="auth-showcase-content">
          <div className="auth-stamp-chip glass-forest">
            <Compass size={15} aria-hidden="true" />
            <span>Aduana de Montaña · Costa Rica</span>
          </div>

          <div className="auth-showcase-card glass-ivory">
            <span className="handwriting-note">¡Pura Vida, explorador!</span>
            <h3>Tu cuaderno digital por las 7 provincias</h3>
            <ul className="auth-perks">
              <li>
                <Sparkles size={16} aria-hidden="true" />
                <span>Explora naturaleza, cultura, gastronomía y hospedaje con filtros avanzados.</span>
              </li>
              <li>
                <BookOpen size={16} aria-hidden="true" />
                <span>Desbloquea sellos digitales e insignias en tu pasaporte interactivo.</span>
              </li>
              <li>
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Control total de tus datos y privacidad bajo la Ley 8968 de Costa Rica.</span>
              </li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  )
}

export function ConfirmEmail({ purpose, code }) {
  const [feedback, setFeedback] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get('password')
    setBusy(true)
    setFeedback('')
    try {
      await api(purpose === 'verify' ? 'auth/verify' : 'auth/reset', {
        method: 'POST',
        body: { token: code, password },
      })
      window.history.replaceState(null, '', window.location.pathname)
      setDone(true)
    } catch (error) {
      setFeedback(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="shell confirm-email-shell">
      <section className="panel account confirm-card glass-ivory">
        <span className="handwriting-note">Verificación de Bitácora</span>
        <h1>{purpose === 'verify' ? 'Confirma tu correo' : 'Crea una nueva contraseña'}</h1>
        {done ? (
          <p className="auth-feedback is-success" role="status">
            Listo. Ya puedes iniciar sesión en tu bitácora.
          </p>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            {purpose === 'reset' && (
              <label className="auth-field">
                <span>Contraseña nueva (mínimo 12 caracteres)</span>
                <div className="input-with-icon">
                  <Lock size={17} aria-hidden="true" />
                  <input name="password" type="password" minLength={12} required autoComplete="new-password" />
                </div>
              </label>
            )}
            <button className="auth-submit-btn" disabled={busy}>
              <span>{busy ? 'Confirmando…' : 'Confirmar'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
        )}
        {feedback && (
          <p className="auth-feedback is-error" role="alert">
            {feedback}
          </p>
        )}
        <a className="secondary rutea-action" href="/?cuenta=1#acceso">
          Volver a RUTEA
        </a>
      </section>
    </main>
  )
}
