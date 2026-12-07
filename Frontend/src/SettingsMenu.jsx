import { useEffect, useRef, useState } from 'react'
import { LogOut, Moon, MousePointer2, RotateCcw, Settings, Sparkles, Sun, Type, Volume2, VolumeX } from 'lucide-react'
import { applyTheme, useTheme } from './utils/theme'
import { useSettings } from './utils/settings'
import './SettingsMenu.css'

const FONT_OPTIONS = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Grande' },
  { id: 'xlarge', label: 'Extra' },
]

export default function SettingsMenu({ soundEnabled, onToggleSound, onLogout, onOpenChange }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const { isDark, toggleTheme } = useTheme()
  const { settings, updateSettings, resetSettings } = useSettings()

  const activeSounds = typeof soundEnabled === 'boolean' ? soundEnabled : settings.sounds

  useEffect(() => {
    onOpenChange?.(open)
  }, [open, onOpenChange])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  function handleSoundToggle() {
    const next = !activeSounds
    updateSettings({ sounds: next })
    if (typeof soundEnabled === 'boolean' && onToggleSound) {
      onToggleSound()
    }
  }

  function handleReset() {
    resetSettings()
    applyTheme('light')
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('rutea-theme-change', { detail: 'light' }))
    }
    if (typeof soundEnabled === 'boolean' && !soundEnabled && onToggleSound) {
      onToggleSound()
    }
  }

  return (
    <div className="rutea-settings-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`rutea-nav-icon-btn rutea-settings-trigger ${open ? 'is-open' : ''}`}
        aria-label="Ajustes de la libreta"
        title="Ajustes"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <Settings size={17} aria-hidden="true" />
      </button>

      {open && (
        <div className="rutea-settings-panel" role="dialog" aria-label="Ajustes de RUTEA">
          <div className="rutea-settings-head">
            <span className="rutea-settings-title">Ajustes</span>
            <button type="button" className="rutea-settings-reset" onClick={handleReset} title="Restablecer valores">
              <RotateCcw size={12} aria-hidden="true" />
              Restablecer
            </button>
          </div>

          <div className="rutea-settings-row">
            <div className="rutea-settings-info">
              {isDark ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}
              <div>
                <strong>Apariencia</strong>
                <small>{isDark ? 'Modo oscuro nocturno' : 'Modo claro luminoso'}</small>
              </div>
            </div>
            <button
              type="button"
              className={`rutea-switch ${isDark ? 'is-on' : ''}`}
              role="switch"
              aria-checked={isDark}
              aria-label="Alternar modo oscuro"
              onClick={toggleTheme}
            >
              <span />
            </button>
          </div>

          <div className="rutea-settings-block">
            <div className="rutea-settings-info">
              <Type size={15} aria-hidden="true" />
              <div>
                <strong>Tamaño de texto</strong>
                <small>Lectura cómoda (Ley 7600)</small>
              </div>
            </div>
            <div className="rutea-font-seg" role="radiogroup" aria-label="Tamaño de texto">
              {FONT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={settings.fontScale === opt.id}
                  className={settings.fontScale === opt.id ? 'is-active' : ''}
                  onClick={() => updateSettings({ fontScale: opt.id })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rutea-settings-row">
            <div className="rutea-settings-info">
              <Sparkles size={15} aria-hidden="true" />
              <div>
                <strong>Animaciones fluidas</strong>
                <small>Paso de hoja y transiciones</small>
              </div>
            </div>
            <button
              type="button"
              className={`rutea-switch ${!settings.reducedMotion ? 'is-on' : ''}`}
              role="switch"
              aria-checked={!settings.reducedMotion}
              aria-label="Activar animaciones fluidas"
              onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
            >
              <span />
            </button>
          </div>

          <div className="rutea-settings-row">
            <div className="rutea-settings-info">
              <MousePointer2 size={15} aria-hidden="true" />
              <div>
                <strong>Cursor brújula</strong>
                <small>Puntero y postales flotantes</small>
              </div>
            </div>
            <button
              type="button"
              className={`rutea-switch ${settings.customCursor ? 'is-on' : ''}`}
              role="switch"
              aria-checked={settings.customCursor}
              aria-label="Activar cursor brújula personalizado"
              onClick={() => updateSettings({ customCursor: !settings.customCursor })}
            >
              <span />
            </button>
          </div>

          <div className="rutea-settings-row">
            <div className="rutea-settings-info">
              {activeSounds ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
              <div>
                <strong>Sonidos</strong>
                <small>Efectos suaves de la libreta</small>
              </div>
            </div>
            <button
              type="button"
              className={`rutea-switch ${activeSounds ? 'is-on' : ''}`}
              role="switch"
              aria-checked={activeSounds}
              aria-label="Activar sonidos de la libreta"
              onClick={handleSoundToggle}
            >
              <span />
            </button>
          </div>

          {onLogout && (
            <div className="rutea-settings-foot">
              <button
                type="button"
                className="rutea-settings-logout"
                onClick={() => {
                  setOpen(false)
                  onLogout()
                }}
              >
                <LogOut size={15} aria-hidden="true" />
                Cerrar sesión
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
