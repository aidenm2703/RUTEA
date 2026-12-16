import { useEffect, useMemo, useState } from 'react'
import {
  Accessibility,
  AlertTriangle,
  ArrowRight,
  Brain,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Landmark,
  Leaf,
  Sparkles,
  Lock,
  MessageSquare,
  Moon,
  PawPrint,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  Sun,
  Trees,
  User,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { api } from './services/api'
import RuteaLoader from './RuteaLoader'
import AccountRemoval from './AccountRemoval'
import AgentMemoryPanel from './AgentMemoryPanel'
import { useTheme } from './utils/theme'
import { useSettings } from './utils/settings'
import './SettingsPage.css'

import AgentCard from './AgentCard'
import AgentStatusPanel from './AgentStatusPanel'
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

const INTEREST_CHIPS = [
  { id: 'nature', label: 'Naturaleza', icon: Trees },
  { id: 'gastronomy', label: 'Gastronomía', icon: Utensils },
  { id: 'culture', label: 'Cultura', icon: Landmark },
  { id: 'accessible', label: 'Accesibilidad en silla de ruedas', icon: Accessibility },
  { id: 'pet_friendly', label: 'Pet-friendly', icon: PawPrint },
]

const PACE_OPTIONS = [
  { id: 'relaxed', label: 'Ritmo tranquilo' },
  { id: 'balanced', label: 'Exploración balanceada' },
  { id: 'active', label: 'Aventura intensa' },
]

const FONT_OPTIONS = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Grande' },
  { id: 'xlarge', label: 'Extra' },
]

const ROLE_TEXT = {
  admin: 'Administración',
  business: 'Negocio + Viajero',
  moderator: 'Moderador',
  auditor: 'Auditor',
  traveler: 'Viajero',
}

export default function SettingsPage({
  token,
  initialSection = 'perfil',
  soundEnabled,
  onToggleSound,
  onOpenEditProfile,
  onOpenBusiness,
  onLogout,
  onProfileSynced,
}) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [activeNav, setActiveNav] = useState(initialSection || 'perfil')
  const [dangerOpen, setDangerOpen] = useState(initialSection === 'zona-critica')

  const [profile, setProfile] = useState(null)
  const [reviews, setReviews] = useState([])

  // Form state (snapshot vs editable)
  const [initialForm, setInitialForm] = useState(null)
  const [form, setForm] = useState({
    displayName: '',
    homeProvince: '',
    language: 'es-CR',
    visibility: 'friends',
    interests: [],
    accessibilityNeeds: [],
    travelStyle: 'balanced',
    allowPersonalization: true,
  })

  const { isDark, toggleTheme } = useTheme()
  const { settings, updateSettings, resetSettings } = useSettings()
  const activeSounds = typeof soundEnabled === 'boolean' ? soundEnabled : settings.sounds

  useEffect(() => {
    if (!token) return undefined
    let cancelled = false
    Promise.all([
      api('me/profile', { token }),
      api('me/preferences', { token }).catch(() => ({ preferences: null })),
      api('reviews/mine', { token }).catch(() => ({ reviews: [] })),
    ])
      .then(([prof, prefRes, revRes]) => {
        if (cancelled) return
        const p = prefRes?.preferences ?? {}
        const loaded = {
          displayName: prof?.display_name ?? '',
          homeProvince: prof?.home_province_slug ?? '',
          language: 'es-CR',
          visibility: p.passport_visibility === 'public' ? 'public' : 'friends',
          interests: Array.isArray(p.interests) ? p.interests : [],
          accessibilityNeeds: Array.isArray(p.accessibility_needs) ? p.accessibility_needs : [],
          travelStyle: p.travel_style || 'balanced',
          allowPersonalization: p.allow_personalization !== false,
        }
        setProfile(prof)
        setReviews(revRes?.reviews ?? [])
        setInitialForm(loaded)
        setForm(loaded)
        setLoading(false)
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'No se pudieron cargar tus ajustes.')
          setLoading(false)
        }
      })
    return () => { cancelled = true }
  }, [token])


  const isDirty = useMemo(() => {
    if (!initialForm) return false
    return JSON.stringify(form) !== JSON.stringify(initialForm)
  }, [form, initialForm])

  function jumpTo(sectionId) {
    setActiveNav(sectionId)
    if (sectionId === 'zona-critica') setDangerOpen(true)
    document.querySelector('.stg-content')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  function toggleChip(chipId) {
    if (chipId === 'accessible') {
      setForm((prev) => {
        const has = prev.accessibilityNeeds.includes('wheelchair')
        return {
          ...prev,
          accessibilityNeeds: has
            ? prev.accessibilityNeeds.filter((i) => i !== 'wheelchair')
            : [...prev.accessibilityNeeds, 'wheelchair'],
        }
      })
      return
    }
    setForm((prev) => {
      const has = prev.interests.includes(chipId)
      return {
        ...prev,
        interests: has ? prev.interests.filter((i) => i !== chipId) : [...prev.interests, chipId],
      }
    })
  }

  function isChipSelected(chipId) {
    if (chipId === 'accessible') return form.accessibilityNeeds.includes('wheelchair')
    return form.interests.includes(chipId)
  }

  async function handleSaveAll() {
    if (!token || saving) return
    const cleanName = form.displayName.trim()
    if (cleanName.length < 2) {
      setError('El nombre de explorador debe tener al menos 2 caracteres.')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const [updatedProfile] = await Promise.all([
        api('me/profile', {
          token,
          method: 'PATCH',
          body: {
            displayName: cleanName,
            homeProvinceSlug: form.homeProvince || null,
          },
        }),
        api('me/preferences', {
          token,
          method: 'PUT',
          body: {
            interests: form.interests,
            dietaryPrefs: [],
            accessibilityNeeds: form.accessibilityNeeds,
            travelStyle: form.travelStyle,
            allowPersonalization: form.allowPersonalization,
            passportVisibility: form.visibility,
          },
        }),
      ])
      setProfile(updatedProfile)
      const synced = { ...form, displayName: cleanName }
      setForm(synced)
      setInitialForm(synced)
      const nextInitial = String(updatedProfile.display_name || 'R').slice(0, 1).toUpperCase()
      window.dispatchEvent(new CustomEvent('rutea-profile-avatar-updated', {
        detail: { avatarUrl: updatedProfile.avatar_url || '', initial: nextInitial },
      }))
      window.dispatchEvent(new CustomEvent('rutea-visibility-updated', {
        detail: { visibility: form.visibility === 'public' ? 'public' : 'private' },
      }))
      onProfileSynced?.(updatedProfile)
      setNotice('Cambios guardados en tu bitácora.')
    } catch (err) {
      setError(err.message || 'No se pudieron guardar los ajustes.')
    } finally {
      setSaving(false)
    }
  }

  function handleExportArco() {
    if (!profile) return
    const payload = {
      exportedAt: new Date().toISOString(),
      legalBasis: 'Ley N.° 8968 · Costa Rica',
      profile,
      preferences: form,
      reviewsCount: reviews.length,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `rutea-datos-arco-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setNotice('Archivo JSON ARCO (Ley 8968) descargado.')
  }

  function handleSoundToggle() {
    const next = !activeSounds
    updateSettings({ sounds: next })
    if (typeof soundEnabled === 'boolean' && onToggleSound) onToggleSound()
  }

  if (loading) {
    return (
      <RuteaLoader
        title="Cargando ajustes de tu bitácora…"
        subtitle="Sincronizando perfil, privacidad y preferencias"
      />
    )
  }

  const handleSlug = `@${String(profile?.display_name || 'viajero').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'viajero'}.cr`
  const passCode = `#CR-PAS-${String(profile?.id || '0482').slice(-4).toUpperCase()}`
  const initial = String(profile?.display_name || 'R').slice(0, 1).toUpperCase()

  const NAV_GROUPS = [
    {
      title: 'CUENTA',
      items: [
        { id: 'perfil', label: 'Mi perfil y pasaporte', icon: User },
        { id: 'negocio', label: 'Mi negocio (Modo comercial)', icon: Store },
        { id: 'resenas', label: 'Mis reseñas', icon: MessageSquare },
      ],
    },
    {
      title: 'EXPERIENCIA',
      items: [
        { id: 'apariencia', label: 'Apariencia y accesibilidad', icon: SlidersHorizontal },
        { id: 'preferencias', label: 'Preferencias de viaje y Ley 7600', icon: Accessibility },
      ],
    },
    {
      title: 'PRIVACIDAD Y DATOS',
      items: [
        { id: 'visibilidad', label: 'Privacidad y visibilidad', icon: Eye },
        { id: 'memoria', label: 'Memoria de Agentes IA', icon: Brain },
        { id: 'zona-critica', label: 'Datos ARCO (Ley 8968)', icon: Download },
      ],
    },
    {
      title: 'SEGURIDAD',
      items: [
        { id: 'zona-critica', label: 'Sesión y Zona crítica', icon: AlertTriangle, danger: true },
      ],
    },
  ]

  return (
    <section className="stg-page" aria-label="Ajustes y configuración de RUTEA">
      {/* Cabecera panorámica verde-laguna estilo Stitch */}
      <header className="stg-hero">
        <div className="stg-hero-top">
          <span className="stg-role-pill">
            <ShieldCheck size={13} aria-hidden="true" />
            Rol activo: {ROLE_TEXT[profile?.role] || 'Viajero'}
          </span>
          <span className="stg-hero-script">Edición de Campo · Costa Rica</span>
        </div>
        <h1>Ajustes de tu bitácora</h1>
        <p>Personalizá tu cuenta, privacidad, accesibilidad Ley 7600 y preferencias de viaje.</p>
      </header>

      {error && <div className="tn-status-toast is-error" role="alert">{error}</div>}
      {notice && <div className="tn-status-toast" role="status">{notice}</div>}

      <div className="stg-layout">
        {/* Sidebar izquierda */}
        <aside className="stg-sidebar" aria-label="Secciones de ajustes">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="stg-nav-group">
              <span className="stg-nav-heading">{group.title}</span>
              {group.items.map(({ id, label, icon: Icon, danger }) => (
                <button
                  key={`${group.title}-${label}`}
                  type="button"
                  className={`stg-nav-btn${activeNav === id && !danger ? ' is-active' : ''}${danger ? ' is-danger' : ''}`}
                  onClick={() => jumpTo(id)}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </aside>

        {/* Columna principal de tarjetas */}
        <div className="stg-content">
          {/* 1. Perfil y Pasaporte */}
          {activeNav === 'perfil' && (
          <article id="settings-sec-perfil" className="stg-card stg-panel-in">
            <div className="stg-card-head">
              <div>
                <h2>Perfil y Pasaporte</h2>
                <p>Tu identidad de viajero en las rutas de Costa Rica</p>
              </div>
              <span className="stg-pass-pill">{passCode}</span>
            </div>

            <div className="stg-identity-strip">
              <div className="stg-identity-left">
                <div className="stg-avatar-box">
                  {profile?.avatar_url ? <img src={profile.avatar_url} alt={profile.display_name} /> : <span>{initial}</span>}
                </div>
                <div>
                  <strong>{form.displayName || profile?.display_name}</strong>
                  <small>{handleSlug}</small>
                </div>
              </div>
              {onOpenEditProfile && (
                <button type="button" className="stg-text-link" onClick={onOpenEditProfile}>
                  Editar foto y banner <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="stg-field-grid">
              <label className="stg-field">
                <span>Nombre de explorador</span>
                <input
                  type="text"
                  maxLength={80}
                  value={form.displayName}
                  onChange={(e) => setForm((prev) => ({ ...prev, displayName: e.target.value }))}
                />
              </label>

              <label className="stg-field">
                <span>Provincia base</span>
                <select
                  value={form.homeProvince}
                  onChange={(e) => setForm((prev) => ({ ...prev, homeProvince: e.target.value }))}
                >
                  {PROVINCE_OPTIONS.map((prov) => (
                    <option key={prov.slug} value={prov.slug}>{prov.label}</option>
                  ))}
                </select>
              </label>
            </div>
          </article>
          )}

          {/* 2. Visibilidad del pasaporte */}
          {activeNav === 'visibilidad' && (
          <article id="settings-sec-visibilidad" className="stg-card stg-panel-in">
            <div className="stg-card-head">
              <div>
                <h2>Visibilidad del pasaporte</h2>
                <p>Elegí quién puede ver tus sellos, rutas guardadas y reseñas</p>
              </div>
            </div>

            <div className="stg-vis-cards" role="radiogroup" aria-label="Visibilidad del pasaporte">
              <button
                type="button"
                role="radio"
                aria-checked={form.visibility !== 'public'}
                className={`stg-vis-card${form.visibility !== 'public' ? ' is-selected' : ''}`}
                onClick={() => setForm((prev) => ({ ...prev, visibility: 'friends' }))}
              >
                <span className="stg-vis-icon"><Lock size={17} aria-hidden="true" /></span>
                <span className="stg-vis-copy">
                  <strong>Privada</strong>
                  <small>Solo amistades y seguidores</small>
                </span>
                <span className="stg-radio-dot" aria-hidden="true" />
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={form.visibility === 'public'}
                className={`stg-vis-card${form.visibility === 'public' ? ' is-selected' : ''}`}
                onClick={() => setForm((prev) => ({ ...prev, visibility: 'public' }))}
              >
                <span className="stg-vis-icon"><Globe size={17} aria-hidden="true" /></span>
                <span className="stg-vis-copy">
                  <strong>Pública</strong>
                  <small>Todos lo pueden ver</small>
                </span>
                <span className="stg-radio-dot" aria-hidden="true" />
              </button>
            </div>
          </article>
          )}

          {/* 3. Preferencias de viaje y Accesibilidad Ley 7600 */}
          {activeNav === 'preferencias' && (
          <article id="settings-sec-preferencias" className="stg-card stg-panel-in">
            <div className="stg-card-head">
              <div>
                <h2>Preferencias de viaje y Accesibilidad Ley 7600</h2>
                <p>Adaptamos las recomendaciones de senderos, hospedajes y parques nacionales</p>
              </div>
              <span className="stg-ley-pill"><Accessibility size={13} aria-hidden="true" /> LEY 7600</span>
            </div>

            <div className="stg-subblock">
              <span className="stg-sub-label">Intereses y accesibilidad</span>
              <div className="stg-chip-wrap">
                {INTEREST_CHIPS.map(({ id, label, icon: Icon }) => {
                  const selected = isChipSelected(id)
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={selected}
                      className={`stg-interest-chip${selected ? ' is-selected' : ''}`}
                      onClick={() => toggleChip(id)}
                    >
                      <Icon size={14} aria-hidden="true" /> {label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="stg-subblock">
              <span className="stg-sub-label">Ritmo de exploración</span>
              <div className="stg-pace-grid" role="radiogroup" aria-label="Ritmo de exploración">
                {PACE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={form.travelStyle === opt.id}
                    className={`stg-pace-btn${form.travelStyle === opt.id ? ' is-selected' : ''}`}
                    onClick={() => setForm((prev) => ({ ...prev, travelStyle: opt.id }))}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="stg-toggle-check">
              <input
                type="checkbox"
                checked={form.allowPersonalization}
                onChange={(e) => setForm((prev) => ({ ...prev, allowPersonalization: e.target.checked }))}
              />
              <span>Usar mis preferencias e historial para recomendarme destinos personalizados</span>
            </label>
          </article>
          )}

          {/* 4. Apariencia y accesibilidad visual */}
          {activeNav === 'apariencia' && (
          <article id="settings-sec-apariencia" className="stg-card stg-panel-in">
            <div className="stg-card-head">
              <div>
                <h2>Apariencia y accesibilidad</h2>
                <p>Ajustes visuales inmediatos del cuaderno RUTEA</p>
              </div>
              <button
                type="button"
                className="stg-reset-btn"
                onClick={() => {
                  resetSettings()
                  setNotice('Ajustes visuales restablecidos.')
                }}
              >
                <RotateCcw size={13} aria-hidden="true" /> Restablecer
              </button>
            </div>

            <div className="stg-pref-rows">
              <div className="stg-pref-row">
                <span>Tema visual</span>
                <div className="rutea-qs-seg">
                  <button type="button" className={!isDark ? 'is-active' : ''} onClick={() => { if (isDark) toggleTheme() }}>
                    <Sun size={13} /> Claro
                  </button>
                  <button type="button" className={isDark ? 'is-active' : ''} onClick={() => { if (!isDark) toggleTheme() }}>
                    <Moon size={13} /> Oscuro
                  </button>
                </div>
              </div>

              <div className="stg-pref-row">
                <span>Tamaño de texto</span>
                <div className="rutea-qs-seg">
                  {FONT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={settings.fontScale === opt.id}
                      className={settings.fontScale === opt.id ? 'is-active' : ''}
                      onClick={() => updateSettings({ fontScale: opt.id })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="stg-pref-row">
                <span>{activeSounds ? <Volume2 size={15} /> : <VolumeX size={15} />} Sonidos de bitácora</span>
                <button type="button" role="switch" aria-checked={activeSounds} className={`rutea-qs-switch ${activeSounds ? 'is-on' : ''}`} onClick={handleSoundToggle}>
                  <span />
                </button>
              </div>

              <div className="stg-pref-row">
                <span><Sparkles size={15} /> Decoraciones de días festivos (Navidad, Año Nuevo y fechas especiales)</span>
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

              <div className="stg-pref-row">
                <span><Leaf size={15} /> Cursor naturalista</span>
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
            </div>
          </article>
          )}

          {/* 5. Mis reseñas */}
          {activeNav === 'resenas' && (
          <article id="settings-sec-resenas" className="stg-card stg-panel-in">
            <div className="stg-card-head">
              <div>
                <h2>Mis reseñas ({reviews.length})</h2>
                <p>Opiniones y calificaciones que has compartido en destinos de Costa Rica</p>
              </div>
            </div>
            {reviews.length === 0 ? (
              <p className="stg-empty-note">Aún no has publicado reseñas. Cuando visites un destino, dejá tu opinión para ayudar a otros viajeros.</p>
            ) : (
              <ul className="stg-reviews-list">
                {reviews.map((rev) => (
                  <li key={rev.id} className="stg-review-item">
                    <div className="stg-review-top">
                      <strong>{rev.place_name || rev.place_slug}</strong>
                      <span className="stg-review-stars"><Star size={13} fill="currentColor" /> {rev.rating}/5</span>
                    </div>
                    {rev.comment && <p>{rev.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </article>
          )}

          <section className="ajustes-agents">
            <AgentStatusPanel token={token} />
            <AgentCard agentId="privacidad" token={token} compact />
          </section>

          {/* 6. Memoria de Agentes IA */}
          {activeNav === 'memoria' && (
          <article id="settings-sec-memoria" className="stg-card stg-panel-in">
            <AgentMemoryPanel token={token} />
          </article>
          )}

          {/* 7. RUTEA Negocios banner */}
          {activeNav === 'negocio' && (
          <article id="settings-sec-negocio" className="stg-biz-banner stg-panel-in">
            <div className="stg-biz-left">
              <span className="stg-biz-icon"><Store size={20} aria-hidden="true" /></span>
              <div>
                <div className="stg-biz-title-row">
                  <h2>RUTEA Negocios</h2>
                  <span className="stg-biz-badge">Modo comercial</span>
                </div>
                <p>Administrá tu hospedaje, tour operador o comercio local sin perder tu acceso normal como viajero.</p>
              </div>
            </div>
            {onOpenBusiness && (
              <button type="button" className="stg-biz-cta" onClick={onOpenBusiness}>
                {['business', 'admin'].includes(profile?.role) ? 'Mi negocio · Panel comercial' : 'Registrar mi negocio'}
                <ExternalLink size={14} aria-hidden="true" />
              </button>
            )}
          </article>
          )}

          {/* 8. Zona crítica y Datos ARCO */}
          {activeNav === 'zona-critica' && (
          <article id="settings-sec-zona-critica" className="stg-danger-card stg-panel-in">
            <button
              type="button"
              className="stg-danger-head"
              aria-expanded={dangerOpen}
              onClick={() => setDangerOpen((v) => !v)}
            >
              <span className="stg-danger-title">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>
                  <strong>Zona crítica · Cerrar mi bitácora</strong>
                  <small>Exportación de datos ARCO (Ley 8968) y eliminación permanente de cuenta</small>
                </span>
              </span>
              <ChevronDown size={18} className={`stg-danger-chev${dangerOpen ? ' is-open' : ''}`} aria-hidden="true" />
            </button>

            {dangerOpen && (
              <div className="stg-danger-body">
                <div className="stg-arco-row">
                  <div>
                    <strong>Exportar mis datos personales (Ley N.° 8968)</strong>
                    <p>Descargá una copia en JSON de tu perfil, preferencias y registros.</p>
                  </div>
                  <button type="button" className="tn-btn tn-btn-secondary" onClick={handleExportArco}>
                    <Download size={14} aria-hidden="true" /> Exportar datos ARCO
                  </button>
                </div>

                <AccountRemoval token={token} mode="danger" onRemoved={() => onLogout?.()} />
              </div>
            )}
          </article>
          )}
        </div>
      </div>

      {/* Barra fija inferior al detectar cambios */}
      {isDirty && (
        <div className="stg-save-bar" role="region" aria-label="Guardar cambios pendientes">
          <span className="stg-save-bar-note">
            <span className="stg-save-dot" aria-hidden="true" />
            Tenés cambios sin guardar en tu bitácora
          </span>
          <div className="stg-save-bar-actions">
            <button
              type="button"
              className="stg-btn-discard"
              disabled={saving}
              onClick={() => setForm(initialForm)}
            >
              Descartar
            </button>
            <button
              type="button"
              className="stg-btn-save"
              disabled={saving}
              onClick={handleSaveAll}
            >
              <Check size={15} aria-hidden="true" />
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
