const PALETTES = {
  favorite: ['#B85C38', '#D96B43', '#E8A856', '#A7C957', '#E07A5F'],
  stamp: ['#386641', '#6A994E', '#A7C957', '#B08968', '#2F6F7E'],
  star: ['#E5A93B', '#F4C95D', '#B85C38', '#A7C957'],
  compare: ['#2F6F7E', '#6A994E', '#8FB8BD', '#A7C957'],
  nature: ['#386641', '#6A994E', '#A7C957', '#2F6F7E', '#DCE8B4'],
}

function getOrigin(source) {
  if (!source) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  // Click/pointer event with real cursor coordinates
  if (typeof source.clientX === 'number' && typeof source.clientY === 'number' && (source.clientX > 0 || source.clientY > 0)) {
    return { x: source.clientX, y: source.clientY }
  }
  // Event with currentTarget or direct DOM element (supports keyboard Enter/Space too!)
  const el = source.currentTarget ?? (source instanceof Element ? source : null)
  if (el?.getBoundingClientRect) {
    const rect = el.getBoundingClientRect()
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

/**
 * Fires a lightweight, organic water/ink droplet burst animation at the click or element position.
 * Respects prefers-reduced-motion automatically and cleans up its DOM nodes after completion.
 */
export function triggerDropletBurst(source, theme = 'nature', options = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  const { x, y } = getOrigin(source)
  const colors = PALETTES[theme] ?? PALETTES.nature
  const count = options.count ?? 14
  const radius = options.radius ?? 56

  const container = document.createElement('div')
  container.className = 'rutea-burst-layer'
  container.style.left = `${x}px`
  container.style.top = `${y}px`
  container.setAttribute('aria-hidden', 'true')

  // Expanding concentric splash ring
  const ring = document.createElement('span')
  ring.className = 'rutea-burst-ring'
  ring.style.borderColor = colors[0]
  container.appendChild(ring)

  for (let i = 0; i < count; i++) {
    const drop = document.createElement('span')
    const isMicro = i % 3 === 0
    drop.className = isMicro ? 'rutea-burst-dot' : 'rutea-burst-drop'

    const baseAngle = (Math.PI * 2 * i) / count
    const jitterAngle = baseAngle + (Math.random() - 0.5) * 0.34
    const dist = radius * (isMicro ? 0.55 + Math.random() * 0.45 : 0.78 + Math.random() * 0.48)
    const dx = Math.cos(jitterAngle) * dist
    const dy = Math.sin(jitterAngle) * dist + 6 // tiny organic gravity curve
    const deg = (jitterAngle * 180) / Math.PI + 45
    const size = isMicro ? 4 + Math.random() * 3.5 : 7 + Math.random() * 4.5
    const delay = Math.random() * 45

    drop.style.setProperty('--dx', `${dx.toFixed(1)}px`)
    drop.style.setProperty('--dy', `${dy.toFixed(1)}px`)
    drop.style.setProperty('--rot', `${deg.toFixed(1)}deg`)
    drop.style.setProperty('--delay', `${delay.toFixed(0)}ms`)
    drop.style.width = `${size.toFixed(1)}px`
    drop.style.height = `${size.toFixed(1)}px`
    drop.style.background = colors[i % colors.length]

    container.appendChild(drop)
  }

  document.body.appendChild(container)
  window.setTimeout(() => {
    container.remove()
  }, 760)
}
