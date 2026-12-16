import { useEffect, useState } from 'react'
import { applyAppLanguage } from './i18n'

const STORAGE_KEY = 'rutea-settings-v1'
const EVENT_NAME = 'rutea-settings-change'

export const DEFAULT_SETTINGS = {
  fontScale: 'normal',
  reducedMotion: false,
  customCursor: true,
  sounds: true,
  seasonalDecor: true,
  language: 'es',
}

export function readStoredSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    const soundsLegacy = localStorage.getItem('rutea-sounds')
    return {
      fontScale: ['normal', 'large', 'xlarge'].includes(parsed.fontScale) ? parsed.fontScale : 'normal',
      reducedMotion: Boolean(parsed.reducedMotion),
      customCursor: parsed.customCursor !== false,
      sounds: typeof parsed.sounds === 'boolean' ? parsed.sounds : soundsLegacy !== 'off',
      seasonalDecor: parsed.seasonalDecor !== false,
      language: parsed.language === 'en' ? 'en' : 'es',
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function applySettings(nextInput) {
  const next = {
    ...DEFAULT_SETTINGS,
    ...nextInput,
    fontScale: ['normal', 'large', 'xlarge'].includes(nextInput?.fontScale) ? nextInput.fontScale : 'normal',
    language: nextInput?.language === 'en' ? 'en' : 'es',
  }
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.setAttribute('data-font-scale', next.fontScale)
    root.setAttribute('data-reduced-motion', next.reducedMotion ? 'true' : 'false')
    root.setAttribute('data-custom-cursor', next.customCursor ? 'true' : 'false')
    applyAppLanguage(next.language)
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    localStorage.setItem('rutea-sounds', next.sounds ? 'on' : 'off')
  } catch {
    // Ignorar si almacenamiento local está restringido
  }
  return next
}

export function initSettings() {
  return applySettings(readStoredSettings())
}

export function useSettings() {
  const [settings, setSettings] = useState(() => initSettings())

  useEffect(() => {
    const onSync = (event) => {
      const next = event?.detail ? applySettings(event.detail) : initSettings()
      setSettings(next)
    }
    window.addEventListener(EVENT_NAME, onSync)
    window.addEventListener('storage', onSync)
    return () => {
      window.removeEventListener(EVENT_NAME, onSync)
      window.removeEventListener('storage', onSync)
    }
  }, [])

  function updateSettings(patch) {
    const current = readStoredSettings()
    const next = applySettings({ ...current, ...patch })
    setSettings(next)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }))
    }
    return next
  }

  function resetSettings() {
    return updateSettings({ ...DEFAULT_SETTINGS })
  }

  return { settings, updateSettings, resetSettings }
}
