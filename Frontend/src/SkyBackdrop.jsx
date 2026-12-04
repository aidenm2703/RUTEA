import { useEffect, useRef } from 'react'
import './SkyBackdrop.css'

export default function SkyBackdrop() {
  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return undefined
    const mediaQuery = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null

    const syncMotion = () => {
      if (mediaQuery?.matches) {
        video.pause()
      } else {
        video.play().catch(() => {
          // Respaldo automático si algún navegador bloquea autoplay
        })
      }
    }

    syncMotion()
    mediaQuery?.addEventListener?.('change', syncMotion)
    return () => mediaQuery?.removeEventListener?.('change', syncMotion)
  }, [])

  return (
    <div className="rutea-sky-backdrop" aria-hidden="true">
      <video
        ref={videoRef}
        className="rutea-sky-video"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        tabIndex={-1}
      >
        <source src="/media/cielo-nubes.webm" type="video/webm" />
      </video>
      <div className="rutea-sky-veil" />
    </div>
  )
}
