import { useState } from 'react'
import { api } from './services/api'
import { playSound, prepareSound } from './services/sounds'

export default function Account({ onLogin, register, setRegister }) {
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (!register) prepareSound()
    const { displayName, email, password } = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setFeedback('')
    try {
      if (register) {
        const { verificationRequired, message } = await api('auth/register', {
          method: 'POST', body: { displayName, email, password, acceptTerms: new FormData(event.currentTarget).has('acceptTerms') },
        })
        setFeedback(message || (verificationRequired ? 'Cuenta creada. Revisa tu correo para activarla.' : 'Cuenta creada. Ya puedes iniciar sesión.'))
        setRegister(false)
      } else {
        const { accessToken } = await api('auth/login', { method: 'POST', body: { email, password } })
        playSound('login')
        onLogin(accessToken)
      }
    } catch (error) {
      setFeedback(register && error.status === 404 ? 'El registro de cuentas está deshabilitado en este entorno.' : error.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="panel account">
    <h2>{register ? 'Crear una cuenta' : 'Iniciar sesión'}</h2>
    <form onSubmit={submit}>
      {register && <label>Nombre<input name="displayName" autoComplete="name" required maxLength={80} /></label>}
      <label>Correo<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Contraseña<input key={register ? 'new' : 'existing'} name="password" type="password" required minLength={register ? 12 : undefined}
        autoComplete={register ? 'new-password' : 'current-password'} /></label>
      {register && <small>Usa al menos 12 caracteres.</small>}
      {register && <label><input type="checkbox" name="acceptTerms" required /> Acepto los <a href="/terminos.html" target="_blank" rel="noopener noreferrer">términos</a> y la <a href="/privacidad.html" target="_blank" rel="noopener noreferrer">política de privacidad</a>.</label>}
      <button disabled={busy}>{busy ? 'Procesando…' : register ? 'Crear cuenta' : 'Entrar'}</button>
    </form>
    {feedback && <p role="status">{feedback}</p>}
    <button className="secondary" disabled={busy} onClick={() => { setFeedback(''); setRegister(!register) }}>
      {register ? 'Ya tengo una cuenta' : 'Crear una cuenta'}
    </button>
    {!register && <EmailRequest />}
  </section>
}

function EmailRequest() {
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  async function send(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setFeedback('')
    try {
      await api(body.purpose === 'reset' ? 'auth/forgot' : 'auth/verify/resend', { method: 'POST', body })
      setFeedback('Si corresponde, recibirás un enlace en tu correo.')
    } catch (error) { setFeedback(error.message) }
    finally { setBusy(false) }
  }
  return <details>
    <summary>Recuperar contraseña o reenviar verificación</summary>
    <form onSubmit={send}>
      <label>Correo <input name="email" type="email" required maxLength={254} /></label>
      <label>Acción <select name="purpose"><option value="reset">Recuperar contraseña</option><option value="verify">Reenviar verificación</option></select></label>
      <button className="secondary" disabled={busy}>Enviar enlace</button>
    </form>
    {feedback && <p role="status">{feedback}</p>}
  </details>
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
      await api(purpose === 'verify' ? 'auth/verify' : 'auth/reset', { method: 'POST', body: { token: code, password } })
      window.history.replaceState(null, '', window.location.pathname)
      setDone(true)
    } catch (error) { setFeedback(error.message) }
    finally { setBusy(false) }
  }

  return <main className="shell">
    <section className="panel account">
      <h1>{purpose === 'verify' ? 'Confirma tu correo' : 'Crea una nueva contraseña'}</h1>
      {done ? <p role="status">Listo. Ya puedes iniciar sesión.</p> : <form onSubmit={submit}>
        {purpose === 'reset' && <label>Contraseña nueva <input name="password" type="password" minLength={12} required autoComplete="new-password" /></label>}
        <button disabled={busy}>Confirmar</button>
      </form>}
      {feedback && <p role="alert">{feedback}</p>}
      <a href="/?cuenta=1#acceso">Volver a RUTEA</a>
    </section>
  </main>
}
