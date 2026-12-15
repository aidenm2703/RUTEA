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
  Leaf,
  Lock,
  LockOpen,
  Mail,
  MapPin,
  ShieldCheck,
  Trees,
  User,
} from 'lucide-react'
import { api } from './services/api'
import { photos } from './media'
import { playSound, prepareSound } from './services/sounds'
import GoogleSignIn from './GoogleSignIn'

export default function Account({ onLogin, register, setRegister, registrationEnabled = false }) {
  const [recovering, setRecovering] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [passwordDraft, setPasswordDraft] = useState('')

  const activeTab = recovering ? 'recover' : registrationEnabled && register ? 'register' : 'login'

  function switchTab(next) {
    setFeedback({ type: '', text: '' })
    setShowPassword(false)
    setPasswordDraft('')
    if (next === 'recover') {
      setRecovering(true)
    } else {
      setRecovering(false)
      setRegister(next === 'register' && registrationEnabled)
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
        // El backend envía el motivo exacto (registro deshabilitado, 409, 401, 503…).
        text: error.message,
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
        {Array.from({ length: 8 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>

      {/* Página izquierda: Libreta interactiva de acceso (P02 mockup) */}
      <section className="auth-ledger" aria-label="Acceso a RUTEA">
        <div className="auth-ledger-top">
          <span className="auth-ledger-tag">
            <Fingerprint size={16} aria-hidden="true" />
            ENTRADA DE EXPLORADOR · EDICIÓN 2026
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
          {registrationEnabled && <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'register'}
            className={activeTab === 'register' ? 'is-active' : ''}
            onClick={() => switchTab('register')}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Crear libreta</span>
          </button>}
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
                <p>Ingresa tus credenciales para continuar explorando senderos, postales y rutas guardadas en Costa Rica.</p>
              </div>
              <form className="auth-form" onSubmit={submitAuth}>
                <label className="auth-field">
                  <span className="auth-field-row">
                    <span>Correo electrónico</span>
                    <span className="folio-code">guardaparque@rutea.cr</span>
                  </span>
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
                  <span>{busy ? 'Abriendo bitácora…' : 'Iniciar sesión'}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>

              <GoogleSignIn onLogin={onLogin} />

              {registrationEnabled && <p className="auth-switch-hint">
                ¿Aún no tienes libreta?{' '}
                <button type="button" className="auth-link-btn" onClick={() => switchTab('register')}>
                  Crear una cuenta
                </button>
              </p>}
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
                <div className="auth-form-row">
                  <label className="auth-field">
                    <span>Nombre de explorador</span>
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
                </div>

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
                  <span>{busy ? 'Creando libreta…' : 'Crear mi libreta'}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>

              <GoogleSignIn onLogin={onLogin} />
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

        <div className="auth-ledger-foot">
          <span>
            <Leaf size={13} aria-hidden="true" /> Custodia SINAC · Ley 8968 · Cero Huella Digital
          </span>
          <span className="folio-code">v2.0-CR</span>
        </div>
      </section>

      {/* Página derecha: Hoja de folleto de campo con postales pegadas (P02 mockup) */}
      <aside className="auth-field-page" aria-label="Folleto de campo de RUTEA">
        <svg className="auth-topo-lines" viewBox="0 0 500 620" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-40 120 Q130 70 280 140 T540 110" fill="none" stroke="#B08968" strokeOpacity="0.24" strokeWidth="1.4" />
          <path d="M-30 260 Q160 210 310 290 T540 250" fill="none" stroke="#2F6F7E" strokeOpacity="0.18" strokeWidth="1.2" />
          <path d="M-40 430 Q140 370 300 455 T540 420" fill="none" stroke="#B08968" strokeOpacity="0.22" strokeWidth="1.4" />
        </svg>

        <div className="auth-field-top">
          <div>
            <div className="auth-coords">
              <MapPin size={13} aria-hidden="true" />
              <span>9°44&apos;51&quot; N, 84°14&apos;02&quot; W</span>
            </div>
            <p className="auth-leaflet-title">FOLLETO DE CAMPO N° CR-2026 · ARENAL &amp; MONTEVERDE</p>
          </div>
          <div className="auth-circular-seal" aria-hidden="true">
            <Compass size={16} />
            <strong>SINAC C.R.</strong>
            <small>EXP. 2026</small>
          </div>
        </div>

        <div className="auth-collage">
          <div className="auth-main-polaroid">
            <span className="auth-archived-label">ARCHIVADO · RUTEA</span>
            <div className="auth-polaroid-frame">
              <img src={photos.volcano.src} alt={photos.volcano.title} loading="lazy" />
              <span className="auth-polaroid-pill glass-ivory">
                <Trees size={13} aria-hidden="true" /> BOSQUE NUBOSO
              </span>
              <div className="auth-polaroid-overlay glass-forest">
                <span className="handwriting-note">&ldquo;Tu historia comienza aquí&rdquo;</span>
                <span className="folio-badge">V-ARENAL</span>
              </div>
            </div>
            <div className="auth-polaroid-caption">
              <span>Kilómetros de recuerdos</span>
              <span className="folio-code">POSTAL N° 18/25</span>
            </div>
          </div>

          <figure className="auth-mini-polaroid">
            <img src={photos.forest.src} alt={photos.forest.title} loading="lazy" />
            <figcaption className="handwriting-note">Bosque · 1,600 msnm</figcaption>
          </figure>
        </div>

        <blockquote className="auth-ranger-quote">
          <span className="auth-quote-icon">
            <ShieldCheck size={18} aria-hidden="true" />
          </span>
          <div>
            <p>&ldquo;Caminar por Costa Rica no es solo viajar, es aprender a leer el bosque.&rdquo;</p>
            <cite>— Registro de Guardaparques, Sector Volcán</cite>
          </div>
        </blockquote>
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
    <div className="journal-desk">
      <main className="journal-notebook confirm-email-shell">
        <div className="journal-corner-ribbon" aria-hidden="true"><span>CR &apos;26</span></div>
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
    </div>
  )
}
