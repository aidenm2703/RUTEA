import { flushSync } from 'react-dom'

let barTimer = 0

export function pulseRouteBar() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.remove('is-rutea-routing')
  void root.offsetWidth
  root.classList.add('is-rutea-routing')
  window.clearTimeout(barTimer)
  barTimer = window.setTimeout(() => {
    root.classList.remove('is-rutea-routing')
  }, 440)
}

export function runViewTransition(updateFn) {
  pulseRouteBar()
  if (typeof document === 'undefined' || typeof updateFn !== 'function') {
    updateFn?.()
    return
  }

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!reduced && typeof document.startViewTransition === 'function') {
    try {
      document.startViewTransition(() => {
        flushSync(updateFn)
      })
      return
    } catch {
      // Fallback directo si el documento está en transición o en segundo plano
    }
  }
  updateFn()
}
