import { ArrowRight, ArrowUpRight, MapPin, Phone } from 'lucide-react'
import { directionsUrl } from './utils/catalog-filters'

const icons = { internal: ArrowRight, external: ArrowUpRight, directions: MapPin, website: ArrowUpRight, phone: Phone }

export default function Action({ kind = 'internal', children, href, destination, placeId, phone, disabled, ...props }) {
  const Icon = icons[kind]
  const external = ['external', 'directions', 'website'].includes(kind)
  const number = phone?.replace(/[^+\d]/g, '')
  const url = kind === 'directions' && destination ? directionsUrl(destination, placeId)
    : kind === 'phone' && /^\+?\d{7,15}$/.test(number ?? '') ? `tel:${number}` : href
  const safeUrl = external && !/^https?:\/\//i.test(url ?? '') ? null : url
  const content = <>{children}<Icon size={17} aria-hidden="true" />
    {external && safeUrl && !disabled && <span className="action-screen-reader"> (se abre en otra pestaña)</span>}</>
  const className = `rutea-action rutea-action-${kind}`
  if (safeUrl && !disabled) return <a className={className} href={safeUrl}
    target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} {...props}>{content}</a>
  return <button type="button" className={className} disabled={disabled || (kind !== 'internal' && !safeUrl)} {...props}>{content}</button>
}
