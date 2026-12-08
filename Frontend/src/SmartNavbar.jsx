import { useEffect, useRef, useState } from 'react'
import { HelpCircle, Menu, Moon, ShieldCheck, Sun, Volume2, VolumeX, X } from 'lucide-react'
import logo from './assets/rutea-logo.svg'
import SettingsMenu from './SettingsMenu'
import { useTranslation } from 'react-i18next'
import { changeLanguage, supportedLanguages } from './i18n'
import { useTheme } from './utils/theme'
import './SmartNavbar.css'

const DEFAULT_ITEMS = [
  { id: 'explorar', label: 'navigation.explorar' },
  { id: 'mapa', label: 'navigation.mapa' },
  { id: 'pasaporte', label: 'navigation.postales' },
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
  onOpenProfile,
  adminMode = false,
  onOpenAdmin,
  ctaLabel = '',
  withSpacer = true,
}) {
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState(() => localStorage.getItem('rutea-profile-avatar') || '')
  const [avatarInitial, setAvatarInitial] = useState(() => localStorage.getItem('rutea-profile-initial') || 'R')
  const { isDark, toggleTheme } = useTheme()
  const { t, i18n } = useTranslation()
  const primaryItems = items === DEFAULT_ITEMS ? items.map((item) => ({ ...item, label: t(item.label) })) : items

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
      if (event?.detail && 'avatarUrl' in event.detail) setAvatarUrl(event.detail.avatarUrl || '')
      else setAvatarUrl(localStorage.getItem('rutea-profile-avatar') || '')
      if (event?.detail?.initial) setAvatarInitial(event.detail.initial)
      else setAvatarInitial(localStorage.getItem('rutea-profile-initial') || 'R')
    }
    window.addEventListener('rutea-profile-avatar-updated', syncAvatar)
    window.addEventListener('storage', syncAvatar)
    return () => {
      window.removeEventListener('rutea-profile-avatar-updated', syncAvatar)
      window.removeEventListener('storage', syncAvatar)
    }
  }, [])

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
        className={`rutea-smart-nav ${primaryItems.length > 5 ? 'is-dense' : ''} ${scrolled ? 'is-scrolled' : ''} ${hidden && !mobileOpen && !moreOpen && !settingsOpen ? 'is-hidden' : ''}`}
      >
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
            aria-label={t("navigation.brandHome")}
          >
            <img src={logo} alt="" />
            <span className="rutea-nav-brand-text">
              <span className="rutea-nav-brand-name">RUTEA</span>
              <small className="rutea-nav-brand-sub">{t("navigation.brandSub")}</small>
            </span>
          </button>

          {/* Opciones principales */}
          <nav className="rutea-nav-links" aria-label={t("navigation.primaryNavigation")} >
            {primaryItems.map((item) => (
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
            <label className="rutea-language-picker">
              <span className="sr-only">{t("navigation.language")}</span>
              <select aria-label={t("navigation.language")} value={i18n.resolvedLanguage || 'es'} onChange={(event) => changeLanguage(event.target.value, token)}>
                {supportedLanguages.map((language) => <option key={language} value={language}>{language.toUpperCase()}</option>)}
              </select>
            </label>
            {adminMode && <button type="button" className="rutea-nav-admin" aria-current={activeKey === 'admin' ? 'page' : undefined} onClick={() => { setMobileOpen(false); setMoreOpen(false); onOpenAdmin?.() }}><ShieldCheck size={16} />{t("navigation.administration")}</button>}
            <button type="button" className="rutea-nav-cta" onClick={handlePlan}>
              <span className="rutea-nav-cta-dot" aria-hidden="true" />
              {ctaLabel || t("navigation.planTrip")}
            </button>

            {secondaryItems.length > 0 && (
              <div className="rutea-nav-more-wrap" ref={moreWrapRef}>
                <button
                  type="button"
                  className={`rutea-nav-help-btn ${isSecondaryActive || moreOpen ? 'is-active' : ''}`}
                  aria-expanded={moreOpen}
                  aria-haspopup="menu"
                  aria-label={t("navigation.helpLabel")}
                  title={t("navigation.helpLabel")}
                  onClick={() => setMoreOpen((v) => !v)}
                >
                  <HelpCircle size={20} strokeWidth={2.2} aria-hidden="true" />
                </button>
                {moreOpen && (
                  <div className="rutea-nav-dropdown" role="menu" aria-label={t("navigation.helpLabel")}>
                    <span className="rutea-nav-dropdown-label">{t("navigation.helpLabel")}</span>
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

            {onOpenProfile && (
              <button
                type="button"
                className={`rutea-nav-avatar-btn ${activeKey === 'pasaporte' ? 'is-active' : ''}`}
                aria-label={t("navigation.myPassport")}
                title={t("navigation.passportTitle")}
                aria-current={activeKey === 'pasaporte' ? 'page' : undefined}
                onClick={() => {
                  setMobileOpen(false)
                  setMoreOpen(false)
                  onOpenProfile()
                }}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt={t("navigation.passportTitle")} />
                ) : (
                  <span>{avatarInitial}</span>
                )}
              </button>
            )}

            <SettingsMenu
              token={token}
              soundEnabled={soundEnabled}
              onToggleSound={onToggleSound}
              onLogout={onLogout}
              onOpenProfile={onOpenProfile}
              onOpenChange={setSettingsOpen}
            />

            <button
              type="button"
              className="rutea-nav-burger"
              aria-label={mobileOpen ? t("navigation.closeMenu") : t("navigation.openMenu")}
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
        <span className="rutea-mobile-section-label">{t("navigation.primaryNavigation")}</span>
        <div className="rutea-mobile-grid">
          {primaryItems.map((item) => (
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

        {adminMode && <button type="button" className="rutea-nav-admin rutea-mobile-admin" tabIndex={mobileOpen ? 0 : -1} onClick={() => { setMobileOpen(false); onOpenAdmin?.() }}><ShieldCheck size={16} />{t("navigation.mobileAdmin")}</button>}

        <button
          type="button"
          className="rutea-nav-cta"
          style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
          tabIndex={mobileOpen ? 0 : -1}
          onClick={handlePlan}
        >
          <span className="rutea-nav-cta-dot" aria-hidden="true" />
          {ctaLabel || t("navigation.planTrip")}
        </button>

        {secondaryItems.length > 0 && (
          <>
            <span className="rutea-mobile-section-label">{t("navigation.helpLabel")}</span>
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
            {isDark ? t("navigation.lightMode") : t("navigation.darkMode")}
          </button>
          {typeof soundEnabled === 'boolean' && onToggleSound && (
            <button
              type="button"
              className="rutea-nav-more-btn"
              tabIndex={mobileOpen ? 0 : -1}
              onClick={onToggleSound}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {soundEnabled ? t("navigation.soundOn") : t("navigation.soundOff")}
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
            >{t("navigation.logout")}</button>
          )}
        </div>
      </div>
    </>
  )
}
