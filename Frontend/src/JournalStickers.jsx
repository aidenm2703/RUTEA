import './JournalStickers.css'

/**
 * 51 stickers troquelados únicos (cero repeticiones entre ninguna vista)
 * dispersos solo en márgenes laterales (debajo de las guirnaldas) y borde
 * inferior, con cantidades variadas (1 a 5) y tamaños grande, mediano y pequeño.
 */
const PAGE_STICKERS = {
  landing: [
    { src: '/stickers/costa-rica.png', pos: { top: '120px', left: '-52px' }, size: 134, rot: -9, mobile: true },
    { src: '/stickers/colibri-flor.png', pos: { top: '20%', right: '-38px' }, size: 74, rot: 12 },
    { src: '/stickers/arco-carreta.png', pos: { top: '46%', left: '-48px' }, size: 100, rot: -8 },
    { src: '/stickers/guaria-morada.png', pos: { top: '62%', right: '-34px' }, size: 68, rot: 13 },
    { src: '/stickers/perezoso-tierno.png', pos: { bottom: '-32px', right: '14%' }, size: 128, rot: 8, mobile: true },
  ],
  inicio: [
    { src: '/stickers/arco-volcan-sol.png', pos: { top: '140px', right: '-52px' }, size: 124, rot: 9, mobile: true },
    { src: '/stickers/cafe-arco.png', pos: { top: '58%', left: '-46px' }, size: 92, rot: -10 },
    { src: '/stickers/colibri-vuelo.png', pos: { bottom: '-26px', left: '18%' }, size: 68, rot: -11, mobile: true },
  ],
  explorar: [
    { src: '/stickers/tucanes.png', pos: { top: '130px', left: '-54px' }, size: 132, rot: -8, mobile: true },
    { src: '/stickers/rana-salto.png', pos: { top: '24%', right: '-36px' }, size: 68, rot: 12 },
    { src: '/stickers/lapa-roja.png', pos: { top: '52%', left: '-48px' }, size: 98, rot: -10 },
    { src: '/stickers/arco-tucan.png', pos: { top: '66%', right: '-46px' }, size: 94, rot: 9 },
    { src: '/stickers/arco-atardecer.png', pos: { bottom: '-32px', left: '24%' }, size: 122, rot: -6, mobile: true },
  ],
  postales: [
    { src: '/stickers/arco-bandera.png', pos: { top: '135px', right: '-50px' }, size: 124, rot: 8, mobile: true },
    { src: '/stickers/venado.png', pos: { top: '38%', left: '-48px' }, size: 96, rot: -9 },
    { src: '/stickers/arco-volcan-noche.png', pos: { top: '66%', right: '-38px' }, size: 70, rot: 11 },
    { src: '/stickers/arco-tucan-flores.png', pos: { bottom: '-30px', left: '16%' }, size: 98, rot: -7, mobile: true },
  ],
  comunidad: [
    { src: '/stickers/lapa-postal.png', pos: { top: '140px', left: '-50px' }, size: 122, rot: -7, mobile: true },
    { src: '/stickers/colibri-hibisco.png', pos: { top: '34%', right: '-46px' }, size: 96, rot: 10 },
    { src: '/stickers/cafe-tazas.png', pos: { top: '66%', left: '-38px' }, size: 72, rot: -9 },
    { src: '/stickers/arco-traje.png', pos: { bottom: '-30px', right: '20%' }, size: 94, rot: 8, mobile: true },
  ],
  biodiversidad: [
    { src: '/stickers/morpho-flores.png', pos: { top: '140px', right: '-54px' }, size: 130, rot: 9, mobile: true },
    { src: '/stickers/rana-ojos-rojos.png', pos: { top: '36%', left: '-48px' }, size: 96, rot: -10 },
    { src: '/stickers/rana-asomada.png', pos: { top: '62%', right: '-34px' }, size: 66, rot: 6 },
    { src: '/stickers/manati.png', pos: { bottom: '-30px', left: '14%' }, size: 104, rot: -8, mobile: true },
  ],
  glosario: [
    { src: '/stickers/marimba.png', pos: { top: '150px', left: '-54px' }, size: 132, rot: -6, mobile: true },
    { src: '/stickers/cafe-mano.png', pos: { top: '48%', right: '-46px' }, size: 92, rot: 10 },
    { src: '/stickers/orquidea-morada.png', pos: { bottom: '-26px', right: '26%' }, size: 66, rot: -12, mobile: true },
  ],
  pasaporte: [
    { src: '/stickers/morpho-azul.png', pos: { top: '140px', right: '-52px' }, size: 126, rot: 10, mobile: true },
    { src: '/stickers/perezoso-siesta.png', pos: { top: '44%', left: '-50px' }, size: 100, rot: -8 },
    { src: '/stickers/mono-tronco.png', pos: { top: '70%', right: '-34px' }, size: 68, rot: 9 },
    { src: '/stickers/arco-volcan.png', pos: { bottom: '-30px', left: '32%' }, size: 94, rot: -6, mobile: true },
  ],
  viajes: [
    { src: '/stickers/arco-perezoso.png', pos: { top: '150px', left: '-50px' }, size: 122, rot: -8, mobile: true },
    { src: '/stickers/tucan-rama.png', pos: { top: '50%', right: '-36px' }, size: 72, rot: 9 },
    { src: '/stickers/cafe-verde.png', pos: { bottom: '-30px', right: '18%' }, size: 94, rot: 8, mobile: true },
  ],
  'year-review': [
    { src: '/stickers/heliconia.png', pos: { top: '150px', left: '-52px' }, size: 128, rot: -9, mobile: true },
    { src: '/stickers/colibri-rama.png', pos: { bottom: '-26px', right: '22%' }, size: 74, rot: 10, mobile: true },
  ],
  notificaciones: [
    { src: '/stickers/rana-rama.png', pos: { top: '140px', right: '-48px' }, size: 118, rot: 9, mobile: true },
    { src: '/stickers/guaria-rosada.png', pos: { bottom: '-26px', left: '20%' }, size: 72, rot: -10, mobile: true },
  ],
  ajustes: [
    { src: '/stickers/marimba-amarilla.png', pos: { top: '160px', left: '-50px' }, size: 122, rot: -7, mobile: true },
    { src: '/stickers/lirios-rosados.png', pos: { bottom: '-26px', right: '16%' }, size: 70, rot: 11, mobile: true },
  ],
  'editar-perfil': [
    { src: '/stickers/perezoso-rama.png', pos: { top: '150px', left: '-36px' }, size: 72, rot: -8, mobile: true },
    { src: '/stickers/arco-playa-bote.png', pos: { bottom: '-30px', right: '24%' }, size: 104, rot: 8, mobile: true },
  ],
  'perfil-usuario': [
    { src: '/stickers/lapa-acuarela.png', pos: { top: '140px', right: '-48px' }, size: 118, rot: 9, mobile: true },
    { src: '/stickers/cafe-taza-doble.png', pos: { bottom: '-26px', left: '22%' }, size: 70, rot: -7, mobile: true },
  ],
  publicar: [
    { src: '/stickers/lapa-perfil.png', pos: { top: '150px', right: '-36px' }, size: 72, rot: 10, mobile: true },
    { src: '/stickers/marimba-clasica.png', pos: { bottom: '-30px', left: '18%' }, size: 120, rot: -7, mobile: true },
  ],
  'mi-negocio': [
    { src: '/stickers/mono-capuchino.png', pos: { bottom: '-28px', right: '20%' }, size: 98, rot: 8, mobile: true },
  ],
  acceso: [
    { src: '/stickers/lapa-tronco.png', pos: { top: '110px', left: '-48px' }, size: 112, rot: -9 },
    { src: '/stickers/arco-perezoso-noche.png', pos: { bottom: '-24px', right: '-42px' }, size: 86, rot: 9 },
  ],
  ayuda: [
    { src: '/stickers/mono-silueta.png', pos: { bottom: '-24px', right: '14%' }, size: 74, rot: 8, mobile: true },
  ],
}

export default function JournalStickers({ page = 'inicio', variant = 'notebook' }) {
  const items = PAGE_STICKERS[page] || []
  if (items.length === 0) return null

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
