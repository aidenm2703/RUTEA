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
  return next
}

export function initTheme() {
  return applyTheme(readStoredTheme())
}

export function useTheme() {
  const [theme, setTheme] = useState(() => initTheme())

  useEffect(() => {
    const onSync = (event) => {
      const next =
        event?.detail === 'dark'
          ? 'dark'
          : event?.detail === 'light'
            ? 'light'
            : readStoredTheme()
      applyTheme(next)
      setTheme(next)
    }

    window.addEventListener(EVENT_NAME, onSync)
    window.addEventListener('storage', onSync)
    return () => {
      window.removeEventListener(EVENT_NAME, onSync)
      window.removeEventListener('storage', onSync)
    }
  }, [])

  function toggleTheme() {
    const isCurrentlyDark =
      (typeof document !== 'undefined' &&
        document.documentElement.getAttribute('data-theme') === 'dark') ||
      theme === 'dark'
    const next = applyTheme(isCurrentlyDark ? 'light' : 'dark')
    setTheme(next)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }))
    }
  }

  return { theme, isDark: theme === 'dark', toggleTheme }
}
