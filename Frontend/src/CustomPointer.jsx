import { useEffect, useRef, useState } from 'react'
import './CustomPointer.css'

export default function CustomPointer() {
  const [enabled, setEnabled] = useState(false)
  const [visible, setVisible] = useState(false)
  const [hoverKind, setHoverKind] = useState('default')
  const [onDark, setOnDark] = useState(false)
  const [pressed, setPressed] = useState(false)
  const [photoPreview, setPhotoPreview] = useState(null)

  const ringRef = useRef(null)
  const dotRef = useRef(null)
  const cardRef = useRef(null)
  const activeTiltRef = useRef(null)
  const posRef = useRef({
    targetX: -120,
    targetY: -120,
    ringX: -120,
    ringY: -120,
    cardX: -120,
    cardY: -120,
    vx: 0,
    tilt: 0,
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const fineQuery = window.matchMedia('(pointer: fine)')
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    const sync = () => {
      const root = document.documentElement
      const cursorAllowed = root.getAttribute('data-custom-cursor') !== 'false'
      const motionAllowed = root.getAttribute('data-reduced-motion') !== 'true'
      const active = fineQuery.matches && !reducedQuery.matches && cursorAllowed && motionAllowed
      setEnabled(active)
      root.classList.toggle('rutea-custom-cursor', active)
    }

    sync()
    fineQuery.addEventListener?.('change', sync)
    reducedQuery.addEventListener?.('change', sync)
    window.addEventListener('rutea-settings-change', sync)
    return () => {
      document.documentElement.classList.remove('rutea-custom-cursor')
      fineQuery.removeEventListener?.('change', sync)
      reducedQuery.removeEventListener?.('change', sync)
      window.removeEventListener('rutea-settings-change', sync)
    }
  }, [])

  useEffect(() => {
    if (!enabled) return undefined

    let rafId = 0
    let running = false

    const updateFrame = () => {
      const p = posRef.current
      p.ringX += (p.targetX - p.ringX) * 0.2
      p.ringY += (p.targetY - p.ringY) * 0.2
      p.cardX += (p.targetX + 24 - p.cardX) * 0.16
      p.cardY += (p.targetY - 18 - p.cardY) * 0.16
      const nextTilt = Math.max(-8, Math.min(8, (p.targetX - p.ringX) * 0.35))
      p.tilt += (nextTilt - p.tilt) * 0.18
      // Si ya no hay movimiento visible, el bucle se detiene (no corre 60 veces por segundo en reposo).
      const settled =
        Math.abs(p.targetX - p.ringX) < 0.05 &&
        Math.abs(p.targetY - p.ringY) < 0.05 &&
        Math.abs(p.targetX + 24 - p.cardX) < 0.05 &&
        Math.abs(p.targetY - 18 - p.cardY) < 0.05 &&
        Math.abs(nextTilt - p.tilt) < 0.01

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${p.targetX}px, ${p.targetY}px, 0) translate(-50%, -50%)`
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${p.ringX}px, ${p.ringY}px, 0) translate(-50%, -50%)`
      }
      if (cardRef.current) {
        const clampedX = Math.min(window.innerWidth - 190, Math.max(12, p.cardX))
        const clampedY = Math.min(window.innerHeight - 170, Math.max(16, p.cardY))
        cardRef.current.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0) rotate(${p.tilt.toFixed(2)}deg)`
      }

      if (settled) {
        running = false
        return
      }
      rafId = window.requestAnimationFrame(updateFrame)
    }

    const startLoop = () => {
      if (running) return
      running = true
      rafId = window.requestAnimationFrame(updateFrame)
    }

    const onPointerMove = (event) => {
      const p = posRef.current
      p.targetX = event.clientX
      p.targetY = event.clientY
      startLoop()
      setVisible(true)

      const target = event.target instanceof Element ? event.target : null
      if (!target) return

      const nativeZone = target.closest('input, textarea, select, [contenteditable="true"], .leaflet-container')
      if (nativeZone) {
        setHoverKind('native')
        setPhotoPreview(null)
        return
      }

      const photoTrigger = target.closest('[data-pointer-photo]')
      if (photoTrigger) {
        const src = photoTrigger.getAttribute('data-pointer-photo')
        const title = photoTrigger.getAttribute('data-pointer-title') || ''
        const sub = photoTrigger.getAttribute('data-pointer-sub') || ''
        setPhotoPreview((prev) => (prev && prev.src === src && prev.title === title ? prev : { src, title, sub }))
      } else {
        setPhotoPreview((prev) => (prev ? null : prev))
      }

      const tiltCard = target.closest('.collectible-card, .taped-postcard')
      if (activeTiltRef.current && activeTiltRef.current !== tiltCard) {
        activeTiltRef.current.style.removeProperty('--pointer-rx')
        activeTiltRef.current.style.removeProperty('--pointer-ry')
        activeTiltRef.current = null
      }
      if (tiltCard instanceof HTMLElement) {
        const rect = tiltCard.getBoundingClientRect()
        const rx = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * -6
        const ry = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 6
        tiltCard.style.setProperty('--pointer-rx', `${rx.toFixed(2)}deg`)
        tiltCard.style.setProperty('--pointer-ry', `${ry.toFixed(2)}deg`)
        activeTiltRef.current = tiltCard
      }

      const isDarkTheme = document.documentElement.getAttribute('data-theme') === 'dark'
      const inLightPaper = Boolean(target.closest('.journal-notebook, .hero-postcard, .hero-glass-dock, .rutea-settings-panel, .rutea-nav-dropdown'))
      const inDarkControl = Boolean(
        target.closest(
          '.specimen-surprise, .rutea-nav-cta, .hero-dock-submit, .auth-submit-btn, .tn-btn-primary, .live-map-toolbar, .p05-physical-cover',
        ),
      )
      const inHeroBg = Boolean(target.closest('.landing-hero')) && !target.closest('.hero-postcard, .hero-glass-dock')
      const inDarkNavbarOrFooter = isDarkTheme && Boolean(target.closest('.rutea-smart-nav, .auth-page-topbar, .site-footer, .rutea-settings-panel, .rutea-nav-dropdown'))
      const darkSurface = inDarkControl || inHeroBg || inDarkNavbarOrFooter || (isDarkTheme && !inLightPaper)
      setOnDark(darkSurface)

      const interactive = target.closest('button, a, summary, [role="tab"], [role="button"], .specimen-card, .collectible-card, .live-point-btn')
      setHoverKind(interactive ? 'interactive' : 'default')
    }

    const onPointerDown = () => setPressed(true)
    const onPointerUp = () => setPressed(false)
    const onPointerLeave = () => {
      setVisible(false)
      setPhotoPreview(null)
      if (activeTiltRef.current) {
        activeTiltRef.current.style.removeProperty('--pointer-rx')
        activeTiltRef.current.style.removeProperty('--pointer-ry')
        activeTiltRef.current = null
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    document.addEventListener('mouseleave', onPointerLeave)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      document.removeEventListener('mouseleave', onPointerLeave)
    }
  }, [enabled])

  if (!enabled) return null

  const hideReticle = !visible || hoverKind === 'native'

  return (
    <div className="rutea-pointer-layer" aria-hidden="true">
      <div
        ref={ringRef}
        className={`rutea-cursor-ring ${hoverKind === 'interactive' ? 'is-interactive' : ''} ${onDark ? 'is-on-dark' : ''} ${pressed ? 'is-pressed' : ''} ${photoPreview ? 'has-photo' : ''} ${hideReticle ? 'is-hidden' : ''}`}
      >
        <span className="rutea-cursor-tick tick-n" />
        <span className="rutea-cursor-tick tick-e" />
        <span className="rutea-cursor-tick tick-s" />
        <span className="rutea-cursor-tick tick-w" />
      </div>

      <div
        ref={dotRef}
        className={`rutea-cursor-dot ${hoverKind === 'interactive' ? 'is-interactive' : ''} ${onDark ? 'is-on-dark' : ''} ${pressed ? 'is-pressed' : ''} ${hideReticle ? 'is-hidden' : ''}`}
      />

      {photoPreview && visible && (
        <figure ref={cardRef} className="rutea-pointer-polaroid">
          <span className="rutea-pointer-tape" />
          <img src={photoPreview.src} alt="" />
          <figcaption>
            <strong>{photoPreview.title}</strong>
            {photoPreview.sub && <small>{photoPreview.sub}</small>}
          </figcaption>
        </figure>
      )}
    </div>
  )
}
