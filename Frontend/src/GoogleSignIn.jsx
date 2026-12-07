import { useEffect, useRef, useState } from 'react'
import { api } from './services/api'
import RuteaLoader from './RuteaLoader'

export default function GoogleSignIn({ onLogin }) {
  const button = useRef(null)
  const acceptTermsRef = useRef(false)
  const onLoginRef = useRef(onLogin)
  const [config, setConfig] = useState(null)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    acceptTermsRef.current = acceptTerms
    onLoginRef.current = onLogin
  }, [acceptTerms, onLogin])

  useEffect(() => {
    let cancelled = false
    api('auth/google/config').then((data) => { if (!cancelled) setConfig(data) }).catch(() => { if (!cancelled) setConfig({ enabled: false }) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!config?.enabled || !config.clientId || !button.current) return undefined
    let cancelled = false
    const render = () => {
      if (cancelled || !window.google?.accounts?.id || !button.current) return
      window.google.accounts.id.initialize({
        client_id: config.clientId,
        callback: async ({ credential }) => {
          if (!acceptTermsRef.current) {
            setMessage('Marca la aceptación de términos y vuelve a elegir Google para continuar.')
            return
          }
          setBusy(true); setMessage('')
          try {
            const { accessToken } = await api('auth/google', { method: 'POST', body: { credential, acceptTerms: true } })
            onLoginRef.current(accessToken)
          } catch (error) { setMessage(error.message) }
          finally { setBusy(false) }
        },
      })
      window.google.accounts.id.renderButton(button.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: 280, locale: 'es' })
    }
    if (window.google?.accounts?.id) { render(); return () => { cancelled = true } }
    const existing = document.querySelector('script[data-rutea-google-identity]')
    const script = existing || document.createElement('script')
    if (!existing) {
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true; script.defer = true; script.dataset.ruteaGoogleIdentity = 'true'
      document.head.appendChild(script)
    }
    script.addEventListener('load', render)
    return () => { cancelled = true; script.removeEventListener('load', render) }
  }, [config])

  if (!config) return null
  if (config.configurationIssue === 'invalid_web_client_id') return <p className="google-signin-error" role="alert">Google está configurado con una credencial que no es un OAuth Client ID web. En backend/env, usa el ID de cliente de tipo aplicación web terminado en <code>.apps.googleusercontent.com</code>; una API key de Maps no sirve para iniciar sesión.</p>
  if (config.enabled !== true) return null
  return <section className="google-signin" aria-label="Inicio rápido con Google">
    <label className="auth-checkbox"><input type="checkbox" checked={acceptTerms} onChange={(event) => setAcceptTerms(event.target.checked)} /><span>Acepto los <a href="/terminos.html" target="_blank" rel="noreferrer">términos</a> y la <a href="/privacidad.html" target="_blank" rel="noreferrer">política de privacidad</a>.</span></label>
    <div ref={button} aria-label="Continuar o registrarse con Google" />
    {busy && <RuteaLoader variant="inline" title="Verificando cuenta…" />}
    {message && <p role="alert">{message}</p>}
  </section>
}
