import { useState } from 'react'
import { api } from './services/api'

export default function AccountRemoval({ token, onRemoved }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function remove(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = Object.fromEntries(new FormData(event.currentTarget))
    try {
      await api('governance/account', { token, method: 'DELETE', body })
      onRemoved()
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  return <details className="panel">
    <summary>Eliminar mi cuenta</summary>
    <p>Al confirmar se eliminan tu cuenta, visitas, favoritos y opiniones. Esta acción es permanente.</p>
    <form className="account-removal" onSubmit={remove}>
      <label>Contraseña <input name="password" type="password" required autoComplete="current-password" /></label>
      <label>Escribe ELIMINAR <input name="confirmation" required pattern="ELIMINAR" autoComplete="off" /></label>
      <button disabled={busy}>{busy ? 'Eliminando…' : 'Eliminar cuenta definitivamente'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
  </details>
}
