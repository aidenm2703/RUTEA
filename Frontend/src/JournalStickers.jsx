import './JournalStickers.css'

/**
 * 51 stickers troquelados únicos con franja blanca distribuidos por página
 * (cero repeticiones entre vistas) combinando tamaños grande (124–140px),
 * mediano (92–104px) y pequeño (66–74px).
 */
const PAGE_STICKERS = {
  landing: [
    { src: '/stickers/costa-rica.png', slot: 'tl', size: 140, rot: -9, mobile: true },
    { src: '/stickers/colibri-flor.png', slot: 'tr', size: 102, rot: 11 },
    { src: '/stickers/guaria-morada.png', slot: 'ml', size: 70, rot: -13 },
    { src: '/stickers/arco-carreta.png', slot: 'mr', size: 98, rot: 8 },
    { src: '/stickers/perezoso-tierno.png', slot: 'br', size: 130, rot: 9, mobile: true },
  ],
  inicio: [
    { src: '/stickers/arco-volcan-sol.png', slot: 'tl', size: 130, rot: -8, mobile: true },
    { src: '/stickers/cafe-arco.png', slot: 'tr', size: 96, rot: 10 },
    { src: '/stickers/colibri-vuelo.png', slot: 'ml', size: 68, rot: -12 },
    { src: '/stickers/lapa-acuarela.png', slot: 'br', size: 98, rot: 9, mobile: true },
  ],
  explorar: [
    { src: '/stickers/tucanes.png', slot: 'tl', size: 136, rot: -9, mobile: true },
    { src: '/stickers/arco-tucan.png', slot: 'tr', size: 96, rot: 9 },
    { src: '/stickers/rana-salto.png', slot: 'ml', size: 68, rot: -10 },
    { src: '/stickers/lapa-roja.png', slot: 'br', size: 100, rot: 8, mobile: true },
  ],
  sellos: [
    { src: '/stickers/arco-bandera.png', slot: 'tl', size: 130, rot: -9, mobile: true },
    { src: '/stickers/venado.png', slot: 'tr', size: 100, rot: 10 },
    { src: '/stickers/arco-playa-bote.png', slot: 'ml', size: 70, rot: -8 },
    { src: '/stickers/arco-volcan-noche.png', slot: 'br', size: 96, rot: 9, mobile: true },
  ],
  comunidad: [
    { src: '/stickers/lapa-postal.png', slot: 'tl', size: 128, rot: -8, mobile: true },
    { src: '/stickers/arco-traje.png', slot: 'tr', size: 96, rot: 10 },
    { src: '/stickers/cafe-tazas.png', slot: 'ml', size: 74, rot: -7 },
    { src: '/stickers/colibri-hibisco.png', slot: 'br', size: 102, rot: 8, mobile: true },
  ],
  biodiversidad: [
    { src: '/stickers/morpho-flores.png', slot: 'tl', size: 134, rot: -9, mobile: true },
    { src: '/stickers/rana-ojos-rojos.png', slot: 'tr', size: 100, rot: 10 },
    { src: '/stickers/rana-asomada.png', slot: 'ml', size: 68, rot: -8 },
    { src: '/stickers/manati.png', slot: 'br', size: 102, rot: 9, mobile: true },
  ],
  glosario: [
    { src: '/stickers/marimba.png', slot: 'tl', size: 138, rot: -7, mobile: true },
    { src: '/stickers/cafe-mano.png', slot: 'tr', size: 94, rot: 9 },
    { src: '/stickers/orquidea-morada.png', slot: 'ml', size: 66, rot: -12 },
    { src: '/stickers/marimba-amarilla.png', slot: 'br', size: 102, rot: 8, mobile: true },
  ],
  pasaporte: [
    { src: '/stickers/morpho-azul.png', slot: 'tl', size: 130, rot: -10, mobile: true },
    { src: '/stickers/perezoso-siesta.png', slot: 'tr', size: 104, rot: 9 },
    { src: '/stickers/mono-tronco.png', slot: 'ml', size: 68, rot: -8 },
    { src: '/stickers/arco-atardecer.png', slot: 'br', size: 96, rot: 9, mobile: true },
  ],
  viajes: [
    { src: '/stickers/arco-volcan.png', slot: 'tl', size: 130, rot: -9, mobile: true },
    { src: '/stickers/tucan-rama.png', slot: 'tr', size: 94, rot: 8 },
    { src: '/stickers/perezoso-rama.png', slot: 'ml', size: 68, rot: -7 },
    { src: '/stickers/cafe-taza-doble.png', slot: 'br', size: 96, rot: 10, mobile: true },
  ],
  resumen: [
    { src: '/stickers/heliconia.png', slot: 'tl', size: 134, rot: -9, mobile: true },
    { src: '/stickers/arco-tucan-flores.png', slot: 'tr', size: 96, rot: 10 },
    { src: '/stickers/colibri-rama.png', slot: 'br', size: 72, rot: 9, mobile: true },
  ],
  notificaciones: [
    { src: '/stickers/rana-rama.png', slot: 'tl', size: 126, rot: -9, mobile: true },
    { src: '/stickers/guaria-rosada.png', slot: 'tr', size: 96, rot: 10 },
    { src: '/stickers/arco-perezoso.png', slot: 'br', size: 70, rot: 8, mobile: true },
  ],
  ajustes: [
    { src: '/stickers/cafe-verde.png', slot: 'tl', size: 126, rot: -8, mobile: true },
    { src: '/stickers/mono-capuchino.png', slot: 'tr', size: 98, rot: 9 },
    { src: '/stickers/lirios-rosados.png', slot: 'br', size: 70, rot: 10, mobile: true },
  ],
  acceso: [
    { src: '/stickers/lapa-tronco.png', slot: 'auth-tl', size: 124, rot: -9 },
    { src: '/stickers/mono-silueta.png', slot: 'auth-bl', size: 66, rot: -10 },
    { src: '/stickers/arco-perezoso-noche.png', slot: 'auth-br', size: 92, rot: 9 },
  ],
  ayuda: [
    { src: '/stickers/marimba-clasica.png', slot: 'tl', size: 128, rot: -8, mobile: true },
    { src: '/stickers/lapa-perfil.png', slot: 'br', size: 72, rot: 10, mobile: true },
  ],
}

export default function JournalStickers({ page = 'inicio', variant = 'notebook' }) {
  const items = PAGE_STICKERS[page] || PAGE_STICKERS.inicio

  return (
    <div
      className={`rutea-stickers-layer rutea-stickers-layer--${variant}`}
      aria-hidden="true"
    >
      {items.map((item) => (
        <img
          key={`${page}-${item.slot}-${item.src}`}
          src={item.src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          data-mobile={item.mobile ? 'keep' : 'hide'}
          className={`rutea-sticker rutea-sticker--${item.slot}`}
          style={{
            '--sticker-size': `${item.size}px`,
            '--sticker-rot': `${item.rot}deg`,
          }}
        />
      ))}
    </div>
  )
}
