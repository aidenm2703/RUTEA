import { useEffect, useState } from 'react'

/**
 * Calcula automáticamente cuántas fichas caben por página (sin pasar de `maxItems`)
 * según la cantidad real de columnas del CSS Grid en el dispositivo actual,
 * garantizando filas completas y cero fichas huérfanas al final de cada página.
 */
export function useGridPageSize(gridRef, maxItems = 10, fallback = 9, recheckKey = null) {
  const [pageSize, setPageSize] = useState(fallback)

  useEffect(() => {
    const compute = () => {
      const el = gridRef?.current
      if (!el || typeof window === 'undefined') return
      const colsTrack = window.getComputedStyle(el).gridTemplateColumns
      if (!colsTrack || colsTrack === 'none') return
      const cols = colsTrack.trim().split(/\s+/).filter(Boolean).length
      if (cols <= 0) return
      const mobileCap = cols === 1 && window.innerWidth <= 640 ? Math.min(maxItems, 6) : maxItems
      const next = Math.max(cols, Math.floor(mobileCap / cols) * cols)
      setPageSize((prev) => (prev === next ? prev : next))
    }

    compute()

    const el = gridRef?.current
    let observer = null
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(compute)
      observer.observe(el)
    }
    window.addEventListener('resize', compute)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', compute)
    }
  }, [gridRef, maxItems, recheckKey])

  return pageSize
}
