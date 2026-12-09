import { useEffect, useRef, useState } from 'react'
import {
  Building2,
  Check,
  ExternalLink,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  MousePointer2,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Star,
  Sun,
  Type,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { api } from './services/api'
import RuteaLoader from './RuteaLoader'
import AccountRemoval from './AccountRemoval'
import { applyTheme, useTheme } from './utils/theme'
import { useSettings } from './utils/settings'
import './SettingsMenu.css'

const FONT_OPTIONS = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Grande' },
  { id: 'xlarge', label: 'Extra' },
]

const PROVINCE_OPTIONS = [
  { slug: '', label: 'Sin definir' },
  { slug: 'san-jose', label: 'San José' },
  { slug: 'alajuela', label: 'Alajuela' },
  { slug: 'cartago', label: 'Cartago' },
  { slug: 'heredia', label: 'Heredia' },
  { slug: 'guanacaste', label: 'Guanacaste' },
  { slug: 'puntarenas', label: 'Puntarenas' },
  { slug: 'limon', label: 'Limón' },
]

const VISIBILITY_OPTIONS = [
  { id: 'friends', label: 'Privada (amistades)' },
  { id: 'public', label: 'Pública (todos)' },
]

export default function SettingsMenu({
  token = '',
  role = '',
  soundEnabled,
  onToggleSound,
  onLogout,
  onOpenProfile,
  onOpenBusiness,
  onOpenChange,
}) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('general')
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' })
  const [profileData, setProfileData] = useState(null)
  const [prefsData, setPrefsData] = useState(null)
  const [displayName, setDisplayName] = useState('')
  const [homeProvince, setHomeProvince] = useState('')
  const [visibility, setVisibility] = useState('friends')
  const [myReviews, setMyReviews] = useState(null)
  const [reviewsError, setReviewsError] = useState('')

  const profileLoading = open && Boolean(token) && tab === 'profile' && !profileData && profileMsg.type !== 'error'
  const reviewsLoading = open && Boolean(token) && tab === 'reviews' && myReviews === null && !reviewsError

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

  // Cargar datos reales del perfil cuando se abre la pestaña Mi perfil
  useEffect(() => {
    if (!open || !token || tab !== 'profile') return undefined
    const controller = new AbortController()
    Promise.all([
      api('me/profile', { token, signal: controller.signal }),
      api('me/preferences', { token, signal: controller.signal }).catch(() => ({ preferences: null })),
    ])
      .then(([profile, prefRes]) => {
        if (controller.signal.aborted) return
        setProfileData(profile)
        setDisplayName(profile.display_name ?? '')
        setHomeProvince(profile.home_province_slug ?? '')
        const p = prefRes?.preferences ?? null
        setPrefsData(p)
        setVisibility(p?.passport_visibility === 'public' ? 'public' : 'friends')
        setProfileMsg({ type: '', text: '' })
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setProfileMsg({ type: 'error', text: err.message || 'No se pudo cargar tu perfil.' })
        }
      })
    return () => controller.abort()
  }, [open, token, tab])

  function handleSoundToggle() {
    const next = !activeSounds
    updateSettings({ sounds: next })
    if (typeof soundEnabled === 'boolean' && onToggleSound) {
      onToggleSound()
    }
  }

  useEffect(() => {
    if (!open || !token || tab !== 'reviews' || myReviews !== null) return undefined
    const controller = new AbortController()
    api('reviews/mine', { token, signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) setMyReviews(res?.reviews ?? [])
      })
      .catch((err) => {
        if (!controller.signal.aborted) setReviewsError(err.message || 'No se pudieron cargar tus reseñas.')
      })
    return () => controller.abort()
  }, [open, token, tab, myReviews])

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

  async function handleSaveProfile(event) {
    event.preventDefault()
    if (!token || profileBusy) return
    const trimmed = displayName.trim()
    if (trimmed.length < 2) {
      setProfileMsg({ type: 'error', text: 'Escribe al menos 2 caracteres para tu nombre.' })
      return
    }
    setProfileBusy(true)
    setProfileMsg({ type: '', text: '' })
    try {
      const updatedProfile = await api('me/profile', {
        token,
        method: 'PATCH',
        body: {
          displayName: trimmed,
          homeProvinceSlug: homeProvince || null,
          homeCantonCode: homeProvince === (profileData?.home_province_slug ?? '') ? (profileData?.home_canton_code ?? null) : null,
        },
      })
      const updatedPrefs = await api('me/preferences', {
        token,
        method: 'PUT',
        body: {
          interests: prefsData?.interests ?? [],
          dietaryPrefs: prefsData?.dietary_prefs ?? [],
          accessibilityNeeds: prefsData?.accessibility_needs ?? [],
          travelStyle: prefsData?.travel_style ?? 'balanced',
          allowPersonalization: prefsData?.allow_personalization ?? true,
          passportVisibility: visibility,
        },
      })
      setProfileData(updatedProfile)
      setPrefsData(updatedPrefs?.preferences ?? prefsData)
      setProfileMsg({ type: 'ok', text: 'Perfil actualizado correctamente.' })
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message || 'No se pudieron guardar los cambios.' })
    } finally {
      setProfileBusy(false)
    }
  }

  const initialLetter = (displayName || profileData?.display_name || 'E').trim().charAt(0).toUpperCase()

  return (
    <div className="rutea-settings-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`rutea-nav-icon-btn rutea-settings-trigger ${open ? 'is-open' : ''}`}
        aria-label="Ajustes de la libreta y perfil"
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
            {tab === 'general' && (
              <button type="button" className="rutea-settings-reset" onClick={handleReset} title="Restablecer valores">
                <RotateCcw size={12} aria-hidden="true" />
                Restablecer
              </button>
            )}
          </div>

          {token && (
            <div className="rutea-settings-tabs" role="tablist" aria-label="Categorías de ajustes">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'general'}
                className={tab === 'general' ? 'is-active' : ''}
                onClick={() => setTab('general')}
              >
                <Settings size={13} aria-hidden="true" />
                General
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'profile'}
                className={tab === 'profile' ? 'is-active' : ''}
                onClick={() => setTab('profile')}
              >
                <User size={13} aria-hidden="true" />
                Mi perfil
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'reviews'}
                className={tab === 'reviews' ? 'is-active' : ''}
                onClick={() => setTab('reviews')}
              >
                <MessageSquare size={13} aria-hidden="true" />
                Mis reseñas
              </button>
            </div>
          )}

          {tab === 'general' ? (
            <>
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
            </>
          ) : tab === 'reviews' ? (
            <div className="rutea-reviews-list">
              {reviewsLoading ? (
                <RuteaLoader variant="inline" title="Cargando tus reseñas…" />
              ) : reviewsError ? (
                <p className="rutea-profile-msg is-error" role="alert">{reviewsError}</p>
              ) : !myReviews?.length ? (
                <p className="rutea-profile-note">
                  Todavía no has publicado reseñas ni comentarios en lugares de Costa Rica.
                </p>
              ) : (
                myReviews.map((rev) => (
                  <article key={rev.id} className="rutea-review-item">
                    <div className="rutea-review-head">
                      <strong>{rev.place_name}</strong>
                      <span className="rutea-review-stars" aria-label={`${rev.rating} de 5 estrellas`}>
                        <Star size={12} fill="currentColor" aria-hidden="true" /> {rev.rating}
                      </span>
                    </div>
                    <p className="rutea-review-comment">&ldquo;{rev.comment}&rdquo;</p>
                    <div className="rutea-review-foot">
                      <time dateTime={rev.created_at}>{String(rev.created_at).slice(0, 10)}</time>
                      <span className={`rutea-review-status is-${rev.status || 'pendiente'}`}>
                        {rev.status === 'aprobada' ? 'Aprobada' : rev.status === 'oculta' ? 'Oculta' : 'Pendiente'}
                      </span>
                    </div>
                  </article>
                ))
              )}
            </div>
          ) : (
            <form className="rutea-profile-form" onSubmit={handleSaveProfile}>
              {profileLoading ? (
                <RuteaLoader variant="inline" title="Cargando tu perfil…" />
              ) : (
                <>
                  <div className="rutea-profile-badge">
                    <span className="rutea-profile-avatar" aria-hidden="true">{initialLetter}</span>
                    <div>
                      <strong>{profileData?.display_name || 'Explorador RUTEA'}</strong>
                      <small>{profileData?.role === 'admin' ? 'Administrador' : 'Cuenta activa · Ley 8968'}</small>
                    </div>
                  </div>

                  <label className="rutea-profile-field">
                    <span><User size={12} aria-hidden="true" /> Nombre de explorador</span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      minLength={2}
                      maxLength={80}
                      required
                    />
                  </label>

                  <label className="rutea-profile-field">
                    <span><MapPin size={12} aria-hidden="true" /> Provincia de origen</span>
                    <select value={homeProvince} onChange={(e) => setHomeProvince(e.target.value)}>
                      {PROVINCE_OPTIONS.map((prov) => (
                        <option key={prov.slug} value={prov.slug}>{prov.label}</option>
                      ))}
                    </select>
                  </label>

                  <div className="rutea-profile-field">
                    <span><Shield size={12} aria-hidden="true" /> Visibilidad del pasaporte</span>
                    <div className="rutea-font-seg" role="radiogroup" aria-label="Visibilidad del pasaporte">
                      {VISIBILITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={visibility === opt.id}
                          className={visibility === opt.id ? 'is-active' : ''}
                          onClick={() => setVisibility(opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {profileMsg.text && (
                    <p className={`rutea-profile-msg ${profileMsg.type === 'error' ? 'is-error' : 'is-ok'}`} role="status">
                      {profileMsg.text}
                    </p>
                  )}

                  <button type="submit" className="rutea-profile-save" disabled={profileBusy}>
                    <Check size={14} aria-hidden="true" />
                    {profileBusy ? 'Guardando…' : 'Guardar perfil'}
                  </button>

                  {onOpenProfile && (
                    <button
                      type="button"
                      className="rutea-profile-link"
                      onClick={() => {
                        setOpen(false)
                        onOpenProfile()
                      }}
                    >
                      Abrir Mi pasaporte y cuenta
                      <ExternalLink size={12} aria-hidden="true" />
                    </button>
                  )}

                  <div style={{ marginTop: 14 }}>
                    <AccountRemoval
                      token={token}
                      mode="danger"
                      onRemoved={() => {
                        setOpen(false)
                        onLogout?.()
                      }}
                    />
                  </div>
                </>
              )}
            </form>
          )}

          {(onOpenBusiness || onLogout) && (
            <div className="rutea-settings-foot" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {token && onOpenBusiness && (
                <button
                  type="button"
                  className="rutea-profile-link"
                  style={{ width: '100%', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, background: 'rgba(45, 111, 97, 0.1)', border: '1px solid rgba(45, 111, 97, 0.28)', color: '#1F5449', fontWeight: 800 }}
                  onClick={() => {
                    setOpen(false)
                    onOpenBusiness()
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <Building2 size={15} aria-hidden="true" />
                    {['business', 'admin'].includes(role) ? 'Mi negocio · Panel comercial' : 'Registrar mi negocio'}
                  </span>
                  <ExternalLink size={13} aria-hidden="true" />
                </button>
              )}
              {onLogout && (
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
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
