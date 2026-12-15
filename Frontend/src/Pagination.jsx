import { ChevronLeft, ChevronRight } from 'lucide-react'
import './Pagination.css'

function buildPageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('ellipsis-start')
  for (let p = start; p <= end; p += 1) pages.push(p)
  if (end < total - 1) pages.push('ellipsis-end')
  pages.push(total)
  return pages
}

/**
 * Paginación reutilizable estilo bitácora RUTEA.
 * Soporta variante estándar (catálogos) y compacta (columnas de biodiversidad).
 */
export default function Pagination({
  currentPage = 1,
  totalItems = 0,
  pageSize = 12,
  onPageChange,
  itemLabel = 'elementos',
  ariaLabel = 'Paginación del catálogo',
  compact = false,
  scrollTargetRef = null,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  if (totalPages <= 1) return null

  const safePage = Math.min(Math.max(1, currentPage), totalPages)
  const from = (safePage - 1) * pageSize + 1
  const to = Math.min(safePage * pageSize, totalItems)
  const pageNumbers = buildPageNumbers(safePage, totalPages)

  function handleChange(nextPage) {
    const clamped = Math.min(Math.max(1, nextPage), totalPages)
    if (clamped === safePage) return
    onPageChange?.(clamped)
    if (scrollTargetRef?.current) {
      scrollTargetRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className={`rutea-pagination-bar${compact ? ' is-compact' : ''}`}>
      <span className="rutea-pagination-summary" role="status">
        {compact
          ? `${from}–${to} de ${totalItems}`
          : `Mostrando ${from}–${to} de ${totalItems} ${itemLabel} · Página ${safePage} de ${totalPages}`}
      </span>

      <nav className="rutea-pagination-nav" aria-label={ariaLabel}>
        <button
          type="button"
          className="rutea-page-btn rutea-page-arrow"
          onClick={() => handleChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          {!compact && <span>Anterior</span>}
        </button>

        <div className="rutea-page-numbers">
          {compact ? (
            <span className="rutea-page-compact-count">
              {safePage} / {totalPages}
            </span>
          ) : (
            pageNumbers.map((item) =>
              typeof item === 'number' ? (
                <button
                  key={item}
                  type="button"
                  className={`rutea-page-btn${item === safePage ? ' is-active' : ''}`}
                  onClick={() => handleChange(item)}
                  aria-label={`Ir a la página ${item}`}
                  aria-current={item === safePage ? 'page' : undefined}
                >
                  {item}
                </button>
              ) : (
                <span key={item} className="rutea-page-ellipsis" aria-hidden="true">
                  …
                </span>
              ),
            )
          )}
        </div>

        <button
          type="button"
          className="rutea-page-btn rutea-page-arrow"
          onClick={() => handleChange(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Página siguiente"
        >
          {!compact && <span>Siguiente</span>}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>
    </div>
  )
}
