import { useRef, useState } from 'react'
import { triggerDropletBurst } from './utils/burst'
import './JournalStickers.css'

const PEELED_STORAGE_KEY = 'rutea-peeled-stickers-v1'

function readPeeledSet() {
  try {
    const raw = sessionStorage.getItem(PEELED_STORAGE_KEY)
    return new Set(raw ? JSON.parse(raw) : [])
  } catch {
    return new Set()
  }
}

function savePeeledSet(set) {
  try {
    sessionStorage.setItem(PEELED_STORAGE_KEY, JSON.stringify([...set]))
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

/**
 * 51 stickers troquelados únicos (cero repeticiones entre vistas),
 * colocados ESTRICTAMENTE fuera del área de lectura (en los márgenes externos
 * del escritorio a la izquierda, derecha y debajo de la libreta) para nunca
 * tapar texto, tarjetas ni botones en ningún tamaño de pantalla.
 */
const PAGE_STICKERS = {
  landing: [
    { src: '/stickers/costa-rica.png', side: 'left', at: '9%', size: 178, rot: -8 },
    { src: '/stickers/colibri-flor.png', side: 'right', at: '20%', size: 80, rot: 12, half: true },
    { src: '/stickers/arco-carreta.png', side: 'left', at: '37%', size: 132, rot: -7 },
    { src: '/stickers/colibri-rama.png', side: 'right', at: '50%', size: 84, rot: -10, half: true },
    { src: '/stickers/lirios-rosados.png', side: 'left', at: '67%', size: 78, rot: 11, half: true },
    { src: '/stickers/guaria-morada.png', side: 'right', at: '81%', size: 72, rot: 13, half: true },
    { src: '/stickers/perezoso-tierno.png', side: 'bottom', at: '22%', size: 142, rot: 7, mobile: true },
  ],
  inicio: [
    { src: '/stickers/arco-volcan-sol.png', side: 'right', at: '21%', size: 152, rot: 8 },
    { src: '/stickers/cafe-arco.png', side: 'left', at: '46%', size: 102, rot: -9, half: true },
    { src: '/stickers/lapa-perfil.png', side: 'right', at: '73%', size: 96, rot: 9, half: true },
    { src: '/stickers/colibri-vuelo.png', side: 'bottom', at: '60%', size: 74, rot: -10, mobile: true },
  ],
  explorar: [
    { src: '/stickers/tucanes.png', side: 'left', at: '5%', size: 176, rot: -8 },
    { src: '/stickers/rana-salto.png', side: 'right', at: '22%', size: 70, rot: 12, half: true },
    { src: '/stickers/lapa-roja.png', side: 'left', at: '41%', size: 116, rot: -9, half: true },
    { src: '/stickers/arco-tucan.png', side: 'right', at: '59%', size: 136, rot: 8 },
    { src: '/stickers/guaria-rosada.png', side: 'left', at: '78%', size: 80, rot: 10, half: true },
    { src: '/stickers/arco-atardecer.png', side: 'bottom', at: '74%', size: 138, rot: -6, mobile: true },
  ],
  postales: [
    { src: '/stickers/arco-bandera.png', side: 'right', at: '56%', size: 152, rot: 8 },
    { src: '/stickers/venado.png', side: 'left', at: '22%', size: 108, rot: -9, half: true },
    { src: '/stickers/arco-volcan-noche.png', side: 'right', at: '84%', size: 74, rot: 10, half: true },
    { src: '/stickers/arco-tucan-flores.png', side: 'bottom', at: '12%', size: 108, rot: -7, mobile: true },
  ],
  comunidad: [
    { src: '/stickers/lapa-postal.png', side: 'left', at: '18%', size: 168, rot: -7 },
    { src: '/stickers/colibri-hibisco.png', side: 'right', at: '11%', size: 108, rot: 10 },
    { src: '/stickers/cafe-tazas.png', side: 'left', at: '54%', size: 78, rot: -9, half: true },
    { src: '/stickers/perezoso-rama.png', side: 'right', at: '78%', size: 82, rot: 8, half: true },
    { src: '/stickers/arco-traje.png', side: 'bottom', at: '42%', size: 106, rot: 8, mobile: true },
  ],
  biodiversidad: [
    { src: '/stickers/morpho-flores.png', side: 'right', at: '22%', size: 164, rot: 9 },
    { src: '/stickers/rana-ojos-rojos.png', side: 'left', at: '61%', size: 108, rot: -10, half: true },
    { src: '/stickers/manati.png', side: 'bottom', at: '84%', size: 116, rot: -8, mobile: true },
  ],
  glosario: [
    { src: '/stickers/marimba.png', side: 'left', at: '44%', size: 164, rot: -6 },
    { src: '/stickers/cafe-mano.png', side: 'right', at: '72%', size: 104, rot: 9 },
    { src: '/stickers/orquidea-morada.png', side: 'bottom', at: '27%', size: 74, rot: -11, half: true, mobile: true },
  ],
  pasaporte: [
    { src: '/stickers/morpho-azul.png', side: 'right', at: '7%', size: 174, rot: 10 },
    { src: '/stickers/perezoso-siesta.png', side: 'left', at: '29%', size: 134, rot: -8 },
    { src: '/stickers/mono-tronco.png', side: 'right', at: '55%', size: 70, rot: 9, half: true },
    { src: '/stickers/cafe-taza-doble.png', side: 'left', at: '76%', size: 78, rot: -7, half: true },
    { src: '/stickers/arco-volcan.png', side: 'bottom', at: '51%', size: 106, rot: -6, mobile: true },
  ],
  viajes: [
    { src: '/stickers/arco-perezoso.png', side: 'left', at: '58%', size: 150, rot: -8 },
    { src: '/stickers/cafe-verde.png', side: 'bottom', at: '82%', size: 106, rot: 8, mobile: true },
  ],
  'year-review': [
    { src: '/stickers/heliconia.png', side: 'right', at: '46%', size: 158, rot: 9 },
  ],
  notificaciones: [
    { src: '/stickers/rana-rama.png', side: 'left', at: '32%', size: 146, rot: -9 },
  ],
  ajustes: [
    { src: '/stickers/marimba-amarilla.png', side: 'right', at: '62%', size: 150, rot: 7 },
  ],
  'editar-perfil': [
    { src: '/stickers/arco-playa-bote.png', side: 'bottom', at: '67%', size: 112, rot: 8, mobile: true },
  ],
  'perfil-usuario': [
    { src: '/stickers/lapa-acuarela.png', side: 'right', at: '31%', size: 146, rot: 9 },
  ],
  publicar: [
    { src: '/stickers/marimba-clasica.png', side: 'bottom', at: '62%', size: 118, rot: -7, mobile: true },
  ],
  'mi-negocio': [
    { src: '/stickers/mono-capuchino.png', side: 'left', at: '48%', size: 110, rot: -8, mobile: false },
  ],
  acceso: [
    { src: '/stickers/arco-perezoso-noche.png', side: 'right', at: '70%', size: 98, rot: 9 },
  ],
  ayuda: [
    { src: '/stickers/mono-silueta.png', side: 'right', at: '54%', size: 82, rot: 8, half: true, mobile: false },
  ],
}

function PeelableSticker({ item, stickerKey, onPeeled }) {
  const [drag, setDrag] = useState({ active: false, x: 0, y: 0, rot: 0, scale: 1 })
  const [peeling, setPeeling] = useState(false)
  const startRef = useRef(null)

  const inlinePos = item.side === 'bottom'
    ? { left: item.at }
    : { top: item.at }

  function triggerPeel(dx, dy, targetEl) {
    if (peeling) return
    setPeeling(true)
    const dirX = Math.abs(dx) > 10
      ? Math.sign(dx) * (Math.abs(dx) + 120)
      : item.side === 'left' ? -130 : item.side === 'right' ? 130 : 24
    const dirY = Math.abs(dy) > 10
      ? Math.sign(dy) * (Math.abs(dy) + 90)
      : item.side === 'bottom' ? 115 : -70
    const spin = item.side === 'left' ? -32 : 32
    setDrag({ active: false, x: dirX, y: dirY, rot: spin, scale: 0.82 })
    try {
      triggerDropletBurst(targetEl, 'stamp', { count: 10, radius: 42 })
    } catch {
      // Ignorar si burst no está disponible
    }
    window.setTimeout(() => onPeeled(stickerKey), 380)
  }

  function handlePointerDown(event) {
    if (peeling || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    startRef.current = { x: event.clientX, y: event.clientY, maxDist: 0 }
    setDrag({ active: true, x: 0, y: 0, rot: item.side === 'left' ? -4 : 4, scale: 1.09 })
  }

  function handlePointerMove(event) {
    if (!startRef.current || peeling) return
    const dx = event.clientX - startRef.current.x
    const dy = event.clientY - startRef.current.y
    const dist = Math.hypot(dx, dy)
    if (dist > startRef.current.maxDist) startRef.current.maxDist = dist
    const rot = Math.max(-28, Math.min(28, dx * 0.22))
    setDrag({ active: true, x: dx, y: dy, rot, scale: 1.1 })
    if (dist >= 58) {
      startRef.current = null
      triggerPeel(dx, dy, event.currentTarget)
    }
  }

  function handlePointerUp(event) {
    if (!startRef.current || peeling) return
    const dx = event.clientX - startRef.current.x
    const dy = event.clientY - startRef.current.y
    const dist = Math.hypot(dx, dy)
    const wasTap = startRef.current.maxDist < 8
    startRef.current = null
    if (wasTap || dist >= 38) {
      triggerPeel(dx, dy, event.currentTarget)
    } else {
      setDrag({ active: false, x: 0, y: 0, rot: 0, scale: 1 })
    }
  }

  function handlePointerCancel() {
    if (peeling) return
    startRef.current = null
    setDrag({ active: false, x: 0, y: 0, rot: 0, scale: 1 })
  }

  return (
    <img
      src={item.src}
      alt=""
      title="Arrastrá o tocá para arrancar este sticker"
      loading="lazy"
      decoding="async"
      draggable="false"
      data-mobile={item.mobile ? 'keep' : 'hide'}
      className={`rutea-sticker rutea-sticker--side-${item.side}${drag.active ? ' is-dragging' : ''}${peeling ? ' is-peeling' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      style={{
        ...inlinePos,
        '--sticker-size': `${item.size}px`,
        '--sticker-rot': `${item.rot}deg`,
        '--sticker-inset': item.half ? '50%' : '25%',
        '--drag-x': `${drag.x}px`,
        '--drag-y': `${drag.y}px`,
        '--drag-rot': `${drag.rot}deg`,
        '--sticker-scale': drag.scale,
      }}
    />
  )
}

export default function JournalStickers({ page = 'inicio', variant = 'notebook' }) {
  const [peeled, setPeeled] = useState(() => readPeeledSet())
  const items = PAGE_STICKERS[page] || []
  if (items.length === 0) return null

  function handlePeeled(key) {
    setPeeled((prev) => {
      const next = new Set(prev)
      next.add(key)
      savePeeledSet(next)
      return next
    })
  }

  return (
    <div
      className={`rutea-stickers-layer rutea-stickers-layer--${variant}`}
      aria-hidden="true"
    >
      {items.map((item, idx) => {
        const key = `${page}-${idx}-${item.src}`
        if (peeled.has(key)) return null
        return (
          <PeelableSticker
            key={key}
            item={item}
            stickerKey={key}
            onPeeled={handlePeeled}
          />
        )
      })}
    </div>
  )
}
