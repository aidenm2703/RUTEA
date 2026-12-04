import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Menu, ShieldCheck, Volume2, VolumeX, X } from 'lucide-react'
import logo from './assets/rutea-logo.svg'
import './SmartNavbar.css'

const PRIMARY_ITEMS = [
  { id: 'explorar', label: 'Explorar' },
  { id: 'mapa', label: 'Mapa vivo' },
  { id: 'pasaporte', label: 'Pasaporte' },
]

export default function SmartNavbar({
  activeKey = '',
  onBrandClick,
  onSelectPrimary,
  onPlanTrip,
  secondaryItems = [],
  onSelectSecondary,
  soundEnabled,
  onToggleSound,
  onLogout,
  adminMode = false,
  onOpenAdmin,
  ctaLabel = 'Planificar viaje',
  withSpacer = true,
}) {
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  const headerRef = useRef(null)
  const moreWrapRef = useRef(null)
  const lastScrollY = useRef(0)
  const tickRef = useRef(false)
  const stateLockRef = useRef({ mobileOpen: false, moreOpen: false })

  useEffect(() => {
    stateLockRef.current = { mobileOpen, moreOpen }
  }, [mobileOpen, moreOpen])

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
        const locked = stateLockRef.current.mobileOpen || stateLockRef.current.moreOpen || focusInside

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
        className={`rutea-smart-nav ${scrolled ? 'is-scrolled' : ''} ${hidden && !mobileOpen && !moreOpen ? 'is-hidden' : ''}`}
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
            aria-label="RUTEA, volver al inicio de la bitácora"
          >
            <img src={logo} alt="" />
            <span className="rutea-nav-brand-text">
              <span className="rutea-nav-brand-name">RUTEA</span>
              <small className="rutea-nav-brand-sub">Bitácora de Costa Rica</small>
            </span>
          </button>

          {/* Opciones principales requeridas */}
          <nav className="rutea-nav-links" aria-label="Navegación principal">
            {PRIMARY_ITEMS.map((item) => (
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

          {/* Acciones derecha + Menú Bitácora + Botón hamburguesa móvil */}
          <div className="rutea-nav-actions">
            {adminMode && <button type="button" className="rutea-nav-admin" aria-current={activeKey === 'admin' ? 'page' : undefined} onClick={() => { setMobileOpen(false); setMoreOpen(false); onOpenAdmin?.() }}><ShieldCheck size={16} />AdministraciÃ³n</button>}
            {secondaryItems.length > 0 && (
              <div className="rutea-nav-more-wrap" ref={moreWrapRef}>
                <button
                  type="button"
                  className={`rutea-nav-more-btn ${isSecondaryActive || moreOpen ? 'is-active' : ''}`}
                  aria-expanded={moreOpen}
                  aria-haspopup="menu"
                  onClick={() => setMoreOpen((v) => !v)}
                >
                  Bitácora <ChevronDown size={14} aria-hidden="true" />
                </button>
                {moreOpen && (
                  <div className="rutea-nav-dropdown" role="menu" aria-label="Secciones de la bitácora">
                    <span className="rutea-nav-dropdown-label">Páginas y guías</span>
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

            <button type="button" className="rutea-nav-cta" onClick={handlePlan}>
              <span className="rutea-nav-cta-dot" aria-hidden="true" />
              {ctaLabel}
            </button>

            {typeof soundEnabled === 'boolean' && onToggleSound && (
              <button
                type="button"
                className="rutea-nav-icon-btn"
                aria-label={soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'}
                onClick={onToggleSound}
              >
                {soundEnabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
              </button>
            )}

            {onLogout && (
              <button type="button" className="rutea-nav-logout" onClick={onLogout}>
                Salir
              </button>
            )}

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
          {PRIMARY_ITEMS.map((item) => (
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

        {adminMode && <button type="button" className="rutea-nav-admin rutea-mobile-admin" tabIndex={mobileOpen ? 0 : -1} onClick={() => { setMobileOpen(false); onOpenAdmin?.() }}><ShieldCheck size={16} />Panel de administraciÃ³n</button>}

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
            <span className="rutea-mobile-section-label">Secciones de bitácora</span>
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

        {(onToggleSound || onLogout) && (
          <div className="rutea-mobile-foot">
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
        )}
      </div>
    </>
  )
}
