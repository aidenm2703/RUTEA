import { useState } from 'react'
import { useTranslation } from 'react-i18next'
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

export default function Account({ onLogin, register, setRegister }) {
  const { t } = useTranslation()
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
              ? t('account.registerPending')
              : t('account.registerDone')),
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
            ? t('account.registrationUnavailable')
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
        text: t('account.recoverySent'),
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
            <span>{t('account.login')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'register'}
            className={activeTab === 'register' ? 'is-active' : ''}
            onClick={() => switchTab('register')}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>{t('account.create')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'recover'}
            className={activeTab === 'recover' ? 'is-active' : ''}
            onClick={() => switchTab('recover')}
          >
            <KeyRound size={15} aria-hidden="true" />
            <span>{t('account.recover')}</span>
          </button>
        </div>

        <div className="auth-panel-stage" key={activeTab}>
          {activeTab === 'login' && (
            <>
              <div className="auth-heading">
                <span className="handwriting-note">{t('account.journal')}</span>
                <h2>{t('account.welcomeBack')}</h2>
                <p>{t('account.loginDescription')}</p>
              </div>
              <form className="auth-form" onSubmit={submitAuth}>
                <label className="auth-field">
                  <span className="auth-field-row">
                    <span>{t('account.email')}</span>
                    <span className="folio-code">guardaparque@rutea.cr</span>
                  </span>
                  <div className="input-with-icon">
                    <Mail size={17} aria-hidden="true" />
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder={t('account.emailPlaceholder')}
                      required
                      maxLength={254}
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span className="auth-field-row">
                    <span>{t('account.password')}</span>
                    <button
                      type="button"
                      className="auth-link-btn"
                      onClick={() => switchTab('recover')}
                    >
                      {t('account.forgotPassword')}
                    </button>
                  </span>
                  <div className="input-with-icon">
                    <Lock size={17} aria-hidden="true" />
                    <input
                      key="existing-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder={t('account.passwordPlaceholder')}
                      required
                    />
                    <button
                      type="button"
                      className="input-eye-btn"
                      aria-label={showPassword ? t('account.hidePassword') : t('account.showPassword')}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <button className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? t('account.opening') : t('account.login')}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>

              <GoogleSignIn onLogin={onLogin} />

              <p className="auth-switch-hint">
{t('account.noJournal')}{' '}
                <button type="button" className="auth-link-btn" onClick={() => switchTab('register')}>{t('account.createAccount')}</button>
              </p>
            </>
          )}

          {activeTab === 'register' && (
            <>
              <div className="auth-heading">
                <span className="handwriting-note">{t('account.newJournal')}</span>
                <h2>{t('account.createPassport')}</h2>
                <p>{t('account.createDescription')}</p>
              </div>
              <form className="auth-form" onSubmit={submitAuth}>
                <div className="auth-form-row">
                  <label className="auth-field">
                    <span>{t('account.explorerName')}</span>
                    <div className="input-with-icon">
                      <User size={17} aria-hidden="true" />
                      <input
                        name="displayName"
                        autoComplete="name"
                        placeholder={t('account.nameExample')}
                        required
                        maxLength={80}
                      />
                    </div>
                  </label>

                  <label className="auth-field">
                    <span>{t('account.email')}</span>
                    <div className="input-with-icon">
                      <Mail size={17} aria-hidden="true" />
                      <input
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder={t('account.emailExample')}
                        required
                        maxLength={254}
                      />
                    </div>
                  </label>
                </div>

                <label className="auth-field">
                  <span>{t('account.securePassword')}</span>
                  <div className="input-with-icon">
                    <Lock size={17} aria-hidden="true" />
                    <input
                      key="new-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder={t('account.minimumCharacters')}
                      required
                      minLength={12}
                      value={passwordDraft}
                      onChange={(event) => setPasswordDraft(event.target.value)}
                    />
                    <button
                      type="button"
                      className="input-eye-btn"
                      aria-label={showPassword ? t('account.hidePassword') : t('account.showPassword') }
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
                        ? t('account.secureLength')
                        : `${t('account.useCharacters')} (${passwordDraft.length}/12)`}
                    </small>
                  </div>
                </label>

                <label className="auth-checkbox">
                  <input type="checkbox" name="acceptTerms" required />
                  <span>
                    Acepto los{' '}
                    <a href="/terminos.html" target="_blank" rel="noopener noreferrer">{t('account.termsLink')}</a>{' '}
                    y la{' '}
                    <a href="/privacidad.html" target="_blank" rel="noopener noreferrer">{t('account.privacyLink')}</a>
                    .
                  </span>
                </label>

                <button className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? t('account.creatingJournal') : t('account.createMyJournal')}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </form>

              <GoogleSignIn onLogin={onLogin} />
            </>
          )}

          {activeTab === 'recover' && (
            <>
              <div className="auth-heading">
                <span className="handwriting-note">{t('account.assistance')}</span>
                <h2>{t('account.recoverAccess')}</h2>
                <p>{t('account.recoverCopy')}</p>
              </div>
              <form className="auth-form" onSubmit={submitRecovery}>
                <label className="auth-field">
                  <span>{t('account.registeredEmail')}</span>
                  <div className="input-with-icon">
                    <Mail size={17} aria-hidden="true" />
                    <input
                      name="email"
                      type="email"
                      placeholder={t('account.emailExample')}
                      required
                      maxLength={254}
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span>{t('account.whatToDo')}</span>
                  <select name="purpose" defaultValue="reset">
                    <option value="reset">{t('account.resetPassword')}</option>
                    <option value="verify">{t('account.resendVerification')}</option>
                  </select>
                </label>

                <button className="auth-submit-btn" disabled={busy}>
                  <span>{busy ? t('account.sendingLink') : t('account.sendEmailLink')}</span>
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
  const { t } = useTranslation()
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
                  <span>{t('account.newPassword')}</span>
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
