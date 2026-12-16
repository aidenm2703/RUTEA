import { useEffect, useRef, useState } from 'react'
import { Bell, Globe, HelpCircle, Menu, Moon, ShieldCheck, Sun, Volume2, VolumeX, X } from 'lucide-react'
import logo from './assets/rutea-logo.svg'
import SettingsMenu from './SettingsMenu'
import { useTheme } from './utils/theme'
import { useSettings } from './utils/settings'
import { prewarmEnglishCache } from './utils/i18n'
import { getActiveSeason } from './utils/seasonal'
import { Garland } from './SeasonalChristmas'
import './SmartNavbar.css'

const DEFAULT_ITEMS = [
  { id: 'explorar', label: 'Explorar' },
  { id: 'mapa', label: 'Mapa vivo' },
  { id: 'pasaporte', label: 'Pasaporte' },
]

export default function SmartNavbar({
  items = DEFAULT_ITEMS,
  activeKey = '',
  onBrandClick,
  onSelectPrimary,
  onPlanTrip,
  secondaryItems = [],
  onSelectSecondary,
  soundEnabled,
  onToggleSound,
  onLogout,
  token = '',
  role = '',
  profileName = '',
  profileAvatar = '',
  profileInitial = 'R',
  onOpenProfile,
  onOpenNotifications,
  unreadNotifications = 0,
  onOpenBusiness,
  onOpenSettings,
  adminMode = false,
  onOpenAdmin,
  ctaLabel = 'Planificar viaje',
  withSpacer = true,
}) {
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [liveAvatar, setLiveAvatar] = useState(null)
  const { isDark, toggleTheme } = useTheme()
  const { settings, updateSettings } = useSettings()
  const isEnglish = settings.language === 'en'

  function toggleLanguage() {
    updateSettings({ language: isEnglish ? 'es' : 'en' })
  }

  const avatarUrl = liveAvatar?.token === token && 'avatarUrl' in liveAvatar ? liveAvatar.avatarUrl : profileAvatar
  const avatarInitial = liveAvatar?.token === token && liveAvatar.initial ? liveAvatar.initial : profileInitial

  const headerRef = useRef(null)
  const moreWrapRef = useRef(null)
  const lastScrollY = useRef(0)
  const tickRef = useRef(false)
  const stateLockRef = useRef({ mobileOpen: false, moreOpen: false, settingsOpen: false })

  useEffect(() => {
    stateLockRef.current = { mobileOpen, moreOpen, settingsOpen }
  }, [mobileOpen, moreOpen, settingsOpen])

  // Smart Hide-on-Scroll-Down / Reveal-on-Scroll-Up with jitter tolerance
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    lastScrollY.current = Math.max(0, window.scrollY || 0)

    const onScroll = () => {
      if (tickRef.current) return
      tickRef.current = true
      window.requestAnimationFrame(() => {
        tickRef.current = false
        const currentY = Math.max(0, window.scrollY || 0)
        setScrolled(currentY > 12)

        const navEl = headerRef.current
        const focusInside = navEl && navEl.contains(document.activeElement)
        const locked = stateLockRef.current.mobileOpen || stateLockRef.current.moreOpen || stateLockRef.current.settingsOpen || focusInside

        if (locked || currentY < 52) {
          setHidden(false)
          lastScrollY.current = currentY
          return
        }

        const delta = currentY - lastScrollY.current
        // Tolerancia de 8 px para evitar parpadeos en desplazamientos mínimos
        if (Math.abs(delta) < 8) return

        if (delta > 0) {
          setHidden(true)
        } else {
          setHidden(false)
        }
        lastScrollY.current = currentY
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const syncAvatar = (event) => {
      if (!event?.detail) return
      setLiveAvatar((prev) => ({
        token,
        avatarUrl: 'avatarUrl' in event.detail ? (event.detail.avatarUrl || '') : (prev?.token === token ? prev.avatarUrl : profileAvatar),
        initial: event.detail.initial || (prev?.token === token ? prev.initial : profileInitial),
      }))
    }
    window.addEventListener('rutea-profile-avatar-updated', syncAvatar)
    return () => {
      window.removeEventListener('rutea-profile-avatar-updated', syncAvatar)
    }
  }, [token, profileAvatar, profileInitial])

  // Cerrar menús con Escape o clic fuera
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMoreOpen(false)
        setMobileOpen(false)
      }
    }
    const onPointerDown = (event) => {
      if (moreWrapRef.current && !moreWrapRef.current.contains(event.target)) {
        setMoreOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [])

  const isSecondaryActive = secondaryItems.some((item) => item.id === activeKey)

  function handlePrimary(id) {
    setMobileOpen(false)
    setMoreOpen(false)
    onSelectPrimary?.(id)
  }

  function handleSecondary(id) {
    setMobileOpen(false)
    setMoreOpen(false)
    onSelectSecondary?.(id)
  }

  function handlePlan() {
    setMobileOpen(false)
    setMoreOpen(false)
    onPlanTrip?.()
  }

  return (
    <>
      {withSpacer && <div className="rutea-navbar-spacer" aria-hidden="true" />}

      <header
        ref={headerRef}
        className={`rutea-smart-nav ${items.length > 5 ? 'is-dense' : ''} ${scrolled ? 'is-scrolled' : ''} ${hidden && !mobileOpen && !moreOpen && !settingsOpen ? 'is-hidden' : ''}`}
      >
        {/* La guirnalda de días festivos respeta el ajuste global de decoraciones festivas */}
        {settings.seasonalDecor && getActiveSeason() === 'christmas' && <Garland />}
        <div className="rutea-nav-inner">
          {/* Isotipo oficial intacto + nombre RUTEA (siempre visible) */}
          <button
            type="button"
            className="rutea-nav-brand"
            onClick={() => {
              setMobileOpen(false)
              setMoreOpen(false)
              onBrandClick?.()
            }}
          >
            <img src={logo} alt="" />
            <span className="rutea-nav-brand-text">
              <span className="rutea-nav-brand-name">RUTEA</span>
              <small className="rutea-nav-brand-sub">Bitácora de Costa Rica</small>
            </span>
          </button>

          {/* Opciones principales */}
          <nav className="rutea-nav-links" aria-label="Navegación principal">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className="rutea-nav-link"
                aria-current={activeKey === item.id ? 'page' : undefined}
                onClick={() => handlePrimary(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Acciones derecha + CTA + Botón de Ayuda (?) + Botón hamburguesa móvil */}
          <div className="rutea-nav-actions">
            {adminMode && (
              <button
                type="button"
                className="rutea-nav-admin"
                title="Panel de administración"
                aria-label="Panel de administración"
                aria-current={activeKey === 'admin' ? 'page' : undefined}
                onClick={() => { setMobileOpen(false); setMoreOpen(false); onOpenAdmin?.() }}
              >
                <ShieldCheck size={16} aria-hidden="true" />
                <span className="rutea-nav-admin-label">Administración</span>
              </button>
            )}
            <button
              type="button"
              className={`rutea-nav-cta${activeKey === 'viajes' ? ' is-active' : ''}`}
              aria-current={activeKey === 'viajes' ? 'page' : undefined}
              onClick={handlePlan}
            >
              <span className="rutea-nav-cta-dot" aria-hidden="true" />
              {ctaLabel}
            </button>

            {secondaryItems.length > 0 && (
              <div className="rutea-nav-more-wrap" ref={moreWrapRef}>
                <button
                  type="button"
                  className={`rutea-nav-help-btn ${isSecondaryActive || moreOpen ? 'is-active' : ''}`}
                  aria-expanded={moreOpen}
                  aria-haspopup="menu"
                  aria-label="Ayuda, preguntas frecuentes y privacidad"
                  title="Ayuda y privacidad"
                  onClick={() => setMoreOpen((v) => !v)}
                >
                  <HelpCircle size={20} strokeWidth={2.2} aria-hidden="true" />
                </button>
                {moreOpen && (
                  <div className="rutea-nav-dropdown" role="menu" aria-label="Ayuda y privacidad">
                    <span className="rutea-nav-dropdown-label">Ayuda y privacidad</span>
                    {secondaryItems.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        role="menuitem"
                        className="rutea-nav-dropdown-item"
                        aria-current={activeKey === sec.id ? 'page' : undefined}
                        onClick={() => handleSecondary(sec.id)}
                      >
                        <span>{sec.label}</span>
                        {activeKey === sec.id && <span aria-hidden="true">●</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {onOpenNotifications && (
              <button
                type="button"
                className={`tn-notif-btn${activeKey === 'notificaciones' ? ' is-active' : ''}`}
                aria-label={`Notificaciones${unreadNotifications > 0 ? `, ${unreadNotifications} sin leer` : ''}`}
                title="Notificaciones"
                aria-current={activeKey === 'notificaciones' ? 'page' : undefined}
                onClick={() => {
                  setMobileOpen(false)
                  setMoreOpen(false)
                  onOpenNotifications()
                }}
              >
                <Bell size={18} strokeWidth={2.2} aria-hidden="true" />
                {unreadNotifications > 0 && (
                  <span className="tn-notif-badge">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>
            )}

            {onOpenProfile && (
              <button
                type="button"
                className={`rutea-nav-avatar-btn ${activeKey === 'pasaporte' ? 'is-active' : ''}`}
                aria-label="Ir a Mi pasaporte"
                title="Mi pasaporte"
                aria-current={activeKey === 'pasaporte' ? 'page' : undefined}
                onClick={() => {
                  setMobileOpen(false)
                  setMoreOpen(false)
                  onOpenProfile()
                }}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Mi pasaporte" />
                ) : (
                  <span>{avatarInitial}</span>
                )}
              </button>
            )}

            <button
              type="button"
              className="rutea-nav-lang-btn"
              data-no-translate="true"
              title={isEnglish ? 'Cambiar a Español' : 'Switch to English'}
              aria-label={isEnglish ? 'Cambiar idioma a Español' : 'Switch language to English'}
              onMouseEnter={() => { if (!isEnglish) prewarmEnglishCache() }}
              onClick={toggleLanguage}
            >
              <Globe size={14} aria-hidden="true" />
              <span>{isEnglish ? 'ES' : 'EN'}</span>
            </button>

            <SettingsMenu
              token={token}
              role={role}
              profileName={profileName}
              profileAvatar={avatarUrl}
              profileInitial={avatarInitial}
              soundEnabled={soundEnabled}
              onToggleSound={onToggleSound}
              onLogout={onLogout}
              onOpenProfile={onOpenProfile}
              onOpenBusiness={onOpenBusiness}
              onOpenSettings={onOpenSettings}
              onOpenChange={setSettingsOpen}
            />

            <button
              type="button"
              className="rutea-nav-burger"
              aria-label={mobileOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
              aria-expanded={mobileOpen}
              aria-controls="rutea-mobile-drawer"
              onClick={() => {
                setHidden(false)
                setMobileOpen((v) => !v)
              }}
            >
              {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {/* Menú móvil desplegable */}
      <div
        id="rutea-mobile-drawer"
        className={`rutea-mobile-drawer ${mobileOpen ? 'is-open' : ''}`}
        aria-hidden={!mobileOpen}
      >
        <span className="rutea-mobile-section-label">Navegación principal</span>
        <div className="rutea-mobile-grid">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="rutea-mobile-link"
              aria-current={activeKey === item.id ? 'page' : undefined}
              tabIndex={mobileOpen ? 0 : -1}
              onClick={() => handlePrimary(item.id)}
            >
              <span>{item.label}</span>
              {activeKey === item.id && <span aria-hidden="true">●</span>}
            </button>
          ))}
        </div>

        {adminMode && <button type="button" className="rutea-nav-admin rutea-mobile-admin" tabIndex={mobileOpen ? 0 : -1} onClick={() => { setMobileOpen(false); onOpenAdmin?.() }}><ShieldCheck size={16} />Panel de administración</button>}

        <button
          type="button"
          className="rutea-nav-cta"
          style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
          tabIndex={mobileOpen ? 0 : -1}
          onClick={handlePlan}
        >
          <span className="rutea-nav-cta-dot" aria-hidden="true" />
          {ctaLabel}
        </button>

        {secondaryItems.length > 0 && (
          <>
            <span className="rutea-mobile-section-label">Ayuda y privacidad</span>
            <div className="rutea-mobile-secondary">
              {secondaryItems.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  className="rutea-mobile-link"
                  style={{ fontSize: '0.82rem', padding: '8px 10px' }}
                  aria-current={activeKey === sec.id ? 'page' : undefined}
                  tabIndex={mobileOpen ? 0 : -1}
                  onClick={() => handleSecondary(sec.id)}
                >
                  <span>{sec.label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="rutea-mobile-foot">
          <button
            type="button"
            className="rutea-nav-more-btn"
            tabIndex={mobileOpen ? 0 : -1}
            aria-pressed={isDark}
            onClick={toggleTheme}
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
            {isDark ? 'Modo claro' : 'Modo oscuro'}
          </button>
          {typeof soundEnabled === 'boolean' && onToggleSound && (
            <button
              type="button"
              className="rutea-nav-more-btn"
              tabIndex={mobileOpen ? 0 : -1}
              onClick={onToggleSound}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {soundEnabled ? 'Sonidos activados' : 'Sonidos silenciados'}
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              className="rutea-nav-logout"
              tabIndex={mobileOpen ? 0 : -1}
              onClick={() => {
                setMobileOpen(false)
                onLogout()
              }}
            >
              Cerrar sesión
            </button>
          )}
        </div>
      </div>
    </>
  )
}
