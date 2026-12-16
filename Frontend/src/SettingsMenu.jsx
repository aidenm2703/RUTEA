import { useEffect, useRef, useState } from 'react'
import {
  ChevronRight,
  Globe,
  Leaf,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { api } from './services/api'
import { useTheme } from './utils/theme'
import { useSettings } from './utils/settings'
import './SettingsMenu.css'

const FONT_OPTIONS = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Grande' },
  { id: 'xlarge', label: 'Extra' },
]

const ROLE_LABELS = {
  admin: 'Admin · CR',
  business: 'Negocio · CR',
  moderator: 'Moderador · CR',
  auditor: 'Auditor · CR',
  traveler: 'Viajero · CR',
}

export default function SettingsMenu({
  token = '',
  role = '',
  profileName = '',
  profileAvatar = '',
  profileInitial = 'R',
  soundEnabled,
  onToggleSound,
  onLogout,
  onOpenProfile,
  onOpenBusiness,
  onOpenSettings,
  onOpenChange,
}) {
  const [open, setOpen] = useState(false)
  const [prefs, setPrefs] = useState(null)
  const [visibility, setVisibility] = useState('friends')
  const [savingVis, setSavingVis] = useState(false)

  const wrapRef = useRef(null)
  const { isDark, toggleTheme } = useTheme()
  const { settings, updateSettings } = useSettings()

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

  useEffect(() => {
    if (!open || !token) return undefined
    const controller = new AbortController()
    api('me/preferences', { token, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return
        const p = res?.preferences ?? null
        setPrefs(p)
        setVisibility(p?.passport_visibility === 'public' ? 'public' : 'friends')
      })
      .catch(() => {})
    return () => controller.abort()
  }, [open, token])

  function handleSoundToggle() {
    const next = !activeSounds
    updateSettings({ sounds: next })
    if (typeof soundEnabled === 'boolean' && onToggleSound) {
      onToggleSound()
    }
  }

  async function handleQuickVisibility(nextVis) {
    if (!token || savingVis || nextVis === visibility) return
    setVisibility(nextVis)
    setSavingVis(true)
    try {
      const updated = await api('me/preferences', {
        token,
        method: 'PUT',
        body: {
          interests: prefs?.interests ?? [],
          dietaryPrefs: prefs?.dietary_prefs ?? [],
          accessibilityNeeds: prefs?.accessibility_needs ?? [],
          travelStyle: prefs?.travel_style ?? 'balanced',
          allowPersonalization: prefs?.allow_personalization ?? true,
          passportVisibility: nextVis,
        },
      })
      if (updated?.preferences) setPrefs(updated.preferences)
      window.dispatchEvent(new CustomEvent('rutea-visibility-updated', {
        detail: { visibility: nextVis === 'public' ? 'public' : 'private' },
      }))
    } catch {
      setVisibility(prefs?.passport_visibility === 'public' ? 'public' : 'friends')
    } finally {
      setSavingVis(false)
    }
  }

  return (
    <div className="rutea-settings-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`rutea-settings-trigger ${open ? 'is-open' : ''}`}
        aria-label="Abrir ajustes rápidos"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Ajustes"
        onClick={() => setOpen((v) => !v)}
      >
        <Settings size={18} aria-hidden="true" />
      </button>

      {open && (
        <div className="rutea-qs-popover" role="dialog" aria-label="Ajustes rápidos de RUTEA">
          {token && (
            <button
              type="button"
              className="rutea-qs-user"
              onClick={() => {
                setOpen(false)
                onOpenProfile?.()
              }}
            >
              <span className="rutea-qs-avatar">
                {profileAvatar ? <img src={profileAvatar} alt="" /> : profileInitial}
              </span>
              <span className="rutea-qs-user-copy">
                <strong>{profileName || 'Explorador RUTEA'}</strong>
                <span className="rutea-qs-user-meta">
                  <span className="rutea-qs-role-pill">{ROLE_LABELS[role] || 'Viajero · CR'}</span>
                  <small>Mi pasaporte</small>
                </span>
              </span>
              <ChevronRight size={16} className="rutea-qs-chev" aria-hidden="true" />
            </button>
          )}

          <div className="rutea-qs-section">
            <span className="rutea-qs-label">AJUSTES RÁPIDOS</span>

            <div className="rutea-qs-row">
              <span className="rutea-qs-row-title">Tema visual</span>
              <div className="rutea-qs-seg" role="radiogroup" aria-label="Tema visual">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!isDark}
                  className={!isDark ? 'is-active' : ''}
                  onClick={() => { if (isDark) toggleTheme() }}
                >
                  <Sun size={13} aria-hidden="true" /> Claro
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isDark}
                  className={isDark ? 'is-active' : ''}
                  onClick={() => { if (!isDark) toggleTheme() }}
                >
                  <Moon size={13} aria-hidden="true" /> Oscuro
                </button>
              </div>
            </div>

            <div className="rutea-qs-row">
              <span className="rutea-qs-row-title">Tamaño de texto</span>
              <div className="rutea-qs-seg" role="radiogroup" aria-label="Tamaño de texto">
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

            <div className="rutea-qs-row">
              <span className="rutea-qs-row-title">
                {activeSounds ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
                Sonidos de bitácora
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={activeSounds}
                className={`rutea-qs-switch ${activeSounds ? 'is-on' : ''}`}
                onClick={handleSoundToggle}
              >
                <span />
              </button>
            </div>

            <div className="rutea-qs-row">
              <span className="rutea-qs-row-title">
                <Globe size={15} aria-hidden="true" />
                Idioma
              </span>
              <div className="rutea-qs-seg" role="radiogroup" aria-label="Idioma" data-no-translate="true">
                <button
                  type="button"
                  role="radio"
                  aria-checked={settings.language !== 'en'}
                  className={settings.language !== 'en' ? 'is-active' : ''}
                  onClick={() => updateSettings({ language: 'es' })}
                >
                  ES
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={settings.language === 'en'}
                  className={settings.language === 'en' ? 'is-active' : ''}
                  onClick={() => updateSettings({ language: 'en' })}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="rutea-qs-row">
              <span className="rutea-qs-row-title">
                <Sparkles size={15} aria-hidden="true" />
                Decoraciones festivas
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.seasonalDecor}
                aria-label="Activar o desactivar decoraciones de días festivos"
                className={`rutea-qs-switch ${settings.seasonalDecor ? 'is-on' : ''}`}
                onClick={() => updateSettings({ seasonalDecor: !settings.seasonalDecor })}
              >
                <span />
              </button>
            </div>

            <div className="rutea-qs-row">
              <span className="rutea-qs-row-title">
                <Leaf size={15} aria-hidden="true" />
                Cursor naturalista
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.customCursor}
                className={`rutea-qs-switch ${settings.customCursor ? 'is-on' : ''}`}
                onClick={() => updateSettings({ customCursor: !settings.customCursor })}
              >
                <span />
              </button>
            </div>

            {token && (
              <div className="rutea-qs-vis-block">
                <span className="rutea-qs-row-title">Visibilidad del pasaporte</span>
                <div className="rutea-qs-seg rutea-qs-seg--full" role="radiogroup" aria-label="Visibilidad del pasaporte">
                  <button
                    type="button"
                    role="radio"
                    disabled={savingVis}
                    aria-checked={visibility !== 'public'}
                    className={visibility !== 'public' ? 'is-active' : ''}
                    onClick={() => handleQuickVisibility('friends')}
                  >
                    Privada
                  </button>
                  <button
                    type="button"
                    role="radio"
                    disabled={savingVis}
                    aria-checked={visibility === 'public'}
                    className={visibility === 'public' ? 'is-active' : ''}
                    onClick={() => handleQuickVisibility('public')}
                  >
                    Pública
                  </button>
                </div>
              </div>
            )}
          </div>

          {token && (
            <div className="rutea-qs-shortcuts">
              {onOpenSettings && (
                <button
                  type="button"
                  className="rutea-qs-link rutea-qs-link--mint"
                  onClick={() => {
                    setOpen(false)
                    onOpenSettings('perfil')
                  }}
                >
                  <span><SlidersHorizontal size={15} aria-hidden="true" /> Todos los ajustes y privacidad</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              )}

              {onOpenBusiness && (
                <button
                  type="button"
                  className="rutea-qs-link rutea-qs-link--ochre"
                  onClick={() => {
                    setOpen(false)
                    onOpenBusiness()
                  }}
                >
                  <span>
                    <Store size={15} aria-hidden="true" />
                    {['business', 'admin'].includes(role) ? 'Mi negocio · Panel comercial' : 'Mi negocio / Registrar negocio'}
                  </span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              )}

              {onOpenSettings && (
                <button
                  type="button"
                  className="rutea-qs-link rutea-qs-link--plain"
                  onClick={() => {
                    setOpen(false)
                    onOpenSettings('resenas')
                  }}
                >
                  <span><MessageSquare size={15} aria-hidden="true" /> Mis reseñas</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {onLogout && (
            <div className="rutea-qs-foot">
              <button
                type="button"
                className="rutea-qs-logout"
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
