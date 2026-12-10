const API_BASE = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export async function api(path, { token, method = 'GET', body, signal, headers } = {}) {
  const response = await fetch(`${API_BASE}/api/${path}`, {
    method,
    signal,
    headers: {
      ...headers,
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...(body && { body: JSON.stringify(body) }),
  })
  const content = await response.json().catch(() => null)
  if (!response.ok || !content) {
    const activeToken = localStorage.getItem('rutea-session') || sessionStorage.getItem('rutea-session')
    if (response.status === 401 && token && activeToken === token) {
      window.dispatchEvent(new Event('rutea-session-expired'))
    }
    const error = new Error(content?.error ?? 'No se pudo conectar con RUTEA. Inténtalo de nuevo.')
    error.status = response.status
    error.details = content
    throw error
  }
  return content
}
