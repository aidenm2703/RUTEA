import './JournalStickers.css'

/**
 * 51 stickers troquelados únicos (cero repeticiones) dispersos en posiciones
 * variadas por todo el perímetro de cada página, con cantidades distintas
 * por vista (de 1 a 6) y tamaños grande, mediano y pequeño.
 */
const PAGE_STICKERS = {
  landing: [
    { src: '/stickers/costa-rica.png', pos: { top: '-30px', left: '-38px' }, size: 138, rot: -9, mobile: true },
    { src: '/stickers/colibri-flor.png', pos: { top: '-26px', right: '22%' }, size: 76, rot: 12 },
    { src: '/stickers/arco-carreta.png', pos: { top: '24%', right: '-40px' }, size: 104, rot: 8 },
    { src: '/stickers/guaria-morada.png', pos: { top: '48%', left: '-34px' }, size: 72, rot: -14 },
    { src: '/stickers/perezoso-tierno.png', pos: { top: '72%', right: '-42px' }, size: 132, rot: 9, mobile: true },
    { src: '/stickers/arco-playa-bote.png', pos: { bottom: '-26px', left: '18%' }, size: 88, rot: -6 },
  ],
  inicio: [
    { src: '/stickers/arco-volcan-sol.png', pos: { top: '-30px', left: '14%' }, size: 128, rot: -7, mobile: true },
    { src: '/stickers/cafe-arco.png', pos: { top: '28%', right: '-38px' }, size: 94, rot: 11 },
    { src: '/stickers/colibri-vuelo.png', pos: { top: '64%', left: '-30px' }, size: 68, rot: -13 },
    { src: '/stickers/lapa-acuarela.png', pos: { bottom: '-26px', right: '-32px' }, size: 102, rot: 8, mobile: true },
  ],
  explorar: [
    { src: '/stickers/tucanes.png', pos: { top: '-28px', left: '-40px' }, size: 134, rot: -8, mobile: true },
    { src: '/stickers/rana-salto.png', pos: { top: '-22px', right: '14%' }, size: 68, rot: 13 },
    { src: '/stickers/lapa-roja.png', pos: { top: '30%', left: '-38px' }, size: 102, rot: -10 },
    { src: '/stickers/arco-tucan.png', pos: { top: '52%', right: '-38px' }, size: 96, rot: 9 },
    { src: '/stickers/tucan-rama.png', pos: { top: '76%', left: '-30px' }, size: 74, rot: -7 },
    { src: '/stickers/arco-atardecer.png', pos: { bottom: '-28px', right: '16%' }, size: 126, rot: 7, mobile: true },
  ],
  sellos: [
    { src: '/stickers/arco-bandera.png', pos: { top: '-30px', right: '18%' }, size: 126, rot: 8, mobile: true },
    { src: '/stickers/venado.png', pos: { top: '22%', left: '-38px' }, size: 98, rot: -9 },
    { src: '/stickers/arco-volcan-noche.png', pos: { top: '56%', right: '-32px' }, size: 72, rot: 11 },
    { src: '/stickers/arco-tucan-flores.png', pos: { bottom: '-26px', left: '12%' }, size: 100, rot: -7 },
    { src: '/stickers/lapa-perfil.png', pos: { bottom: '-22px', right: '-26px' }, size: 70, rot: 10, mobile: true },
  ],
  comunidad: [
    { src: '/stickers/lapa-postal.png', pos: { top: '-28px', left: '-38px' }, size: 126, rot: -7, mobile: true },
    { src: '/stickers/colibri-hibisco.png', pos: { top: '18%', right: '-38px' }, size: 100, rot: 10 },
    { src: '/stickers/cafe-tazas.png', pos: { top: '54%', left: '-34px' }, size: 74, rot: -9 },
    { src: '/stickers/arco-traje.png', pos: { top: '74%', right: '-36px' }, size: 96, rot: 8 },
    { src: '/stickers/cafe-taza-doble.png', pos: { bottom: '-22px', left: '24%' }, size: 68, rot: -6, mobile: true },
  ],
  biodiversidad: [
    { src: '/stickers/morpho-flores.png', pos: { top: '-32px', right: '12%' }, size: 134, rot: 9, mobile: true },
    { src: '/stickers/rana-ojos-rojos.png', pos: { top: '20%', left: '-38px' }, size: 96, rot: -10 },
    { src: '/stickers/rana-asomada.png', pos: { top: '48%', right: '-28px' }, size: 68, rot: 6 },
    { src: '/stickers/manati.png', pos: { top: '72%', left: '-40px' }, size: 104, rot: -8 },
    { src: '/stickers/heliconia.png', pos: { bottom: '-30px', right: '18%' }, size: 128, rot: 8, mobile: true },
  ],
  glosario: [
    { src: '/stickers/marimba.png', pos: { top: '-28px', left: '16%' }, size: 136, rot: -6, mobile: true },
    { src: '/stickers/cafe-mano.png', pos: { top: '36%', right: '-36px' }, size: 94, rot: 10 },
    { src: '/stickers/orquidea-morada.png', pos: { top: '68%', left: '-28px' }, size: 66, rot: -12 },
    { src: '/stickers/marimba-amarilla.png', pos: { bottom: '-24px', right: '-34px' }, size: 104, rot: 7, mobile: true },
  ],
  pasaporte: [
    { src: '/stickers/morpho-azul.png', pos: { top: '-28px', left: '-38px' }, size: 128, rot: -11, mobile: true },
    { src: '/stickers/perezoso-siesta.png', pos: { top: '34%', right: '-40px' }, size: 104, rot: 8 },
    { src: '/stickers/mono-tronco.png', pos: { top: '66%', left: '-28px' }, size: 68, rot: -8 },
    { src: '/stickers/arco-volcan.png', pos: { bottom: '-26px', left: '42%' }, size: 94, rot: 6, mobile: true },
  ],
  viajes: [
    { src: '/stickers/perezoso-rama.png', pos: { top: '-24px', right: '20%' }, size: 74, rot: 10, mobile: true },
    { src: '/stickers/arco-perezoso.png', pos: { top: '42%', left: '-40px' }, size: 126, rot: -8 },
    { src: '/stickers/cafe-verde.png', pos: { bottom: '-24px', right: '-34px' }, size: 94, rot: 9, mobile: true },
  ],
  resumen: [
    { src: '/stickers/colibri-rama.png', pos: { top: '-24px', left: '12%' }, size: 76, rot: -11, mobile: true },
    { src: '/stickers/rana-rama.png', pos: { bottom: '-26px', right: '-36px' }, size: 126, rot: 8, mobile: true },
  ],
  notificaciones: [
    { src: '/stickers/guaria-rosada.png', pos: { top: '-26px', right: '14%' }, size: 100, rot: 11, mobile: true },
    { src: '/stickers/mono-capuchino.png', pos: { bottom: '-22px', left: '-30px' }, size: 72, rot: -9, mobile: true },
  ],
  ajustes: [
    { src: '/stickers/lirios-rosados.png', pos: { top: '-22px', right: '24%' }, size: 72, rot: 12, mobile: true },
    { src: '/stickers/marimba-clasica.png', pos: { bottom: '-26px', left: '-38px' }, size: 124, rot: -7, mobile: true },
  ],
  acceso: [
    { src: '/stickers/lapa-tronco.png', pos: { top: '-34px', left: '-44px' }, size: 116, rot: -10 },
    { src: '/stickers/arco-perezoso-noche.png', pos: { bottom: '-24px', right: '-42px' }, size: 86, rot: 9 },
  ],
  ayuda: [
    { src: '/stickers/mono-silueta.png', pos: { bottom: '-22px', right: '12%' }, size: 76, rot: 8, mobile: true },
  ],
}

export default function JournalStickers({ page = 'inicio', variant = 'notebook' }) {
  const items = PAGE_STICKERS[page] || PAGE_STICKERS.inicio

  return (
    <div
      className={`rutea-stickers-layer rutea-stickers-layer--${variant}`}
      aria-hidden="true"
    >
      {items.map((item, idx) => (
        <img
          key={`${page}-${idx}-${item.src}`}
          src={item.src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          data-mobile={item.mobile ? 'keep' : 'hide'}
          className="rutea-sticker"
          style={{
            ...item.pos,
            '--sticker-size': `${item.size}px`,
            '--sticker-rot': `${item.rot}deg`,
          }}
        />
      ))}
    </div>
  )
}
