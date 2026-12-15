import './JournalStickers.css'

/**
 * Stickers troquelados con franja blanca colocados alrededor de los bordes
 * de la libreta RUTEA, tematizados por página y siempre sin bloquear controles.
 */
const PAGE_STICKERS = {
  landing: [
    { src: '/stickers/costa-rica.png', slot: 'tl', size: 118, rot: -9, mobile: true },
    { src: '/stickers/colibri-flor.png', slot: 'tr', size: 102, rot: 11 },
    { src: '/stickers/guaria-morada.png', slot: 'ml', size: 96, rot: -12 },
    { src: '/stickers/arco-carreta.png', slot: 'mr', size: 94, rot: 8 },
    { src: '/stickers/morpho-azul.png', slot: 'bl-mid', size: 92, rot: -14 },
    { src: '/stickers/perezoso-tierno.png', slot: 'br', size: 104, rot: 9, mobile: true },
  ],
  inicio: [
    { src: '/stickers/costa-rica.png', slot: 'tl', size: 114, rot: -8, mobile: true },
    { src: '/stickers/cafe-arco.png', slot: 'tr', size: 92, rot: 10 },
    { src: '/stickers/colibri-vuelo.png', slot: 'ml', size: 96, rot: -11 },
    { src: '/stickers/arco-volcan.png', slot: 'br', size: 96, rot: 8, mobile: true },
  ],
  explorar: [
    { src: '/stickers/lapa-roja.png', slot: 'tl', size: 96, rot: -10, mobile: true },
    { src: '/stickers/arco-tucan.png', slot: 'tr', size: 94, rot: 9 },
    { src: '/stickers/rana-ojos-rojos.png', slot: 'ml', size: 94, rot: -8 },
    { src: '/stickers/tucanes.png', slot: 'br', size: 106, rot: 7, mobile: true },
  ],
  sellos: [
    { src: '/stickers/arco-carreta.png', slot: 'tl', size: 96, rot: -9, mobile: true },
    { src: '/stickers/arco-bandera.png', slot: 'tr', size: 92, rot: 10 },
    { src: '/stickers/venado.png', slot: 'ml', size: 98, rot: -7 },
    { src: '/stickers/arco-volcan-noche.png', slot: 'br', size: 94, rot: 9, mobile: true },
  ],
  comunidad: [
    { src: '/stickers/lapa-postal.png', slot: 'tl', size: 92, rot: -8, mobile: true },
    { src: '/stickers/arco-traje.png', slot: 'tr', size: 94, rot: 10 },
    { src: '/stickers/cafe-tazas.png', slot: 'ml', size: 100, rot: -7 },
    { src: '/stickers/colibri-hibisco.png', slot: 'br', size: 102, rot: 8, mobile: true },
  ],
  biodiversidad: [
    { src: '/stickers/morpho-flores.png', slot: 'tl', size: 104, rot: -9, mobile: true },
    { src: '/stickers/rana-ojos-rojos.png', slot: 'tr', size: 98, rot: 10 },
    { src: '/stickers/manati.png', slot: 'ml', size: 100, rot: -8 },
    { src: '/stickers/heliconia.png', slot: 'br', size: 104, rot: 9, mobile: true },
  ],
  glosario: [
    { src: '/stickers/marimba.png', slot: 'tl', size: 108, rot: -7, mobile: true },
    { src: '/stickers/cafe-tazas.png', slot: 'tr', size: 98, rot: 9 },
    { src: '/stickers/guaria-morada.png', slot: 'ml', size: 94, rot: -11 },
    { src: '/stickers/arco-carreta.png', slot: 'br', size: 94, rot: 8, mobile: true },
  ],
  pasaporte: [
    { src: '/stickers/costa-rica.png', slot: 'tl', size: 112, rot: -8, mobile: true },
    { src: '/stickers/morpho-azul.png', slot: 'tr', size: 94, rot: 12 },
    { src: '/stickers/venado.png', slot: 'ml', size: 96, rot: -7 },
    { src: '/stickers/perezoso-tierno.png', slot: 'br', size: 98, rot: 9, mobile: true },
  ],
  viajes: [
    { src: '/stickers/arco-volcan.png', slot: 'tl', size: 94, rot: -9, mobile: true },
    { src: '/stickers/tucanes.png', slot: 'tr', size: 104, rot: 8 },
    { src: '/stickers/perezoso-rama.png', slot: 'ml', size: 88, rot: -6 },
    { src: '/stickers/cafe-arco.png', slot: 'br', size: 92, rot: 10, mobile: true },
  ],
  resumen: [
    { src: '/stickers/arco-volcan-noche.png', slot: 'tl', size: 94, rot: -9, mobile: true },
    { src: '/stickers/colibri-vuelo.png', slot: 'tr', size: 96, rot: 11 },
    { src: '/stickers/arco-bandera.png', slot: 'ml', size: 92, rot: -8 },
    { src: '/stickers/rana-salto.png', slot: 'br', size: 96, rot: 9, mobile: true },
  ],
  notificaciones: [
    { src: '/stickers/colibri-vuelo.png', slot: 'tl', size: 98, rot: -10, mobile: true },
    { src: '/stickers/guaria-morada.png', slot: 'tr', size: 92, rot: 10 },
    { src: '/stickers/arco-perezoso.png', slot: 'br', size: 94, rot: 8, mobile: true },
  ],
  ajustes: [
    { src: '/stickers/arco-perezoso.png', slot: 'tl', size: 92, rot: -8, mobile: true },
    { src: '/stickers/cafe-arco.png', slot: 'tr', size: 90, rot: 9 },
    { src: '/stickers/guaria-morada.png', slot: 'br', size: 94, rot: 10, mobile: true },
  ],
  acceso: [
    { src: '/stickers/costa-rica.png', slot: 'auth-tl', size: 106, rot: -9 },
    { src: '/stickers/guaria-morada.png', slot: 'auth-bl', size: 86, rot: -11 },
    { src: '/stickers/arco-volcan.png', slot: 'auth-br', size: 86, rot: 9 },
  ],
  ayuda: [
    { src: '/stickers/colibri-hibisco.png', slot: 'tl', size: 98, rot: -9, mobile: true },
    { src: '/stickers/arco-bandera.png', slot: 'tr', size: 90, rot: 9 },
    { src: '/stickers/perezoso-tierno.png', slot: 'br', size: 94, rot: 8, mobile: true },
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
