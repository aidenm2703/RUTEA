import { useEffect, useState } from 'react'

const STORAGE_KEY = 'rutea-theme'
const EVENT_NAME = 'rutea-theme-change'

export function readStoredTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light'
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', next)
    document.documentElement.style.colorScheme = next
  }
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Ignorar si almacenamiento local está restringido
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }))
  }
  return next
}

export function initTheme() {
  return applyTheme(readStoredTheme())
}

export function useTheme() {
  const [theme, setTheme] = useState(() => readStoredTheme())

  useEffect(() => {
    applyTheme(theme)
    const onSync = (event) => {
      if (event.detail === 'dark' || event.detail === 'light') {
        setTheme(event.detail)
      }
    }
    window.addEventListener(EVENT_NAME, onSync)
    return () => window.removeEventListener(EVENT_NAME, onSync)
  }, [theme])

  function toggleTheme() {
    setTheme((prev) => applyTheme(prev === 'dark' ? 'light' : 'dark'))
  }

  return { theme, isDark: theme === 'dark', toggleTheme }
}
