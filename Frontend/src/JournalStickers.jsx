import './JournalStickers.css'

/**
 * 51 stickers troquelados únicos (cero repeticiones entre vistas),
 * colocados ESTRICTAMENTE fuera del área de lectura (en los márgenes externos
 * del escritorio a la izquierda, derecha y debajo de la libreta) para nunca
 * tapar texto, tarjetas ni botones en ningún tamaño de pantalla.
 */
const PAGE_STICKERS = {
  landing: [
    { src: '/stickers/costa-rica.png', side: 'left', at: '120px', size: 128, rot: -8 },
    { src: '/stickers/colibri-flor.png', side: 'right', at: '18%', size: 74, rot: 12 },
    { src: '/stickers/arco-carreta.png', side: 'left', at: '46%', size: 98, rot: -7 },
    { src: '/stickers/guaria-morada.png', side: 'right', at: '62%', size: 68, rot: 13 },
    { src: '/stickers/perezoso-tierno.png', side: 'bottom', at: '14%', size: 92, rot: 7, mobile: true },
  ],
  inicio: [
    { src: '/stickers/arco-volcan-sol.png', side: 'right', at: '130px', size: 118, rot: 8 },
    { src: '/stickers/cafe-arco.png', side: 'left', at: '52%', size: 90, rot: -9 },
    { src: '/stickers/colibri-vuelo.png', side: 'bottom', at: '22%', size: 66, rot: -10, mobile: true },
  ],
  explorar: [
    { src: '/stickers/tucanes.png', side: 'left', at: '130px', size: 124, rot: -8 },
    { src: '/stickers/rana-salto.png', side: 'right', at: '24%', size: 66, rot: 12 },
    { src: '/stickers/lapa-roja.png', side: 'left', at: '52%', size: 96, rot: -9 },
    { src: '/stickers/arco-tucan.png', side: 'right', at: '66%', size: 92, rot: 8 },
    { src: '/stickers/arco-atardecer.png', side: 'bottom', at: '72%', size: 88, rot: -6, mobile: true },
  ],
  postales: [
    { src: '/stickers/arco-bandera.png', side: 'right', at: '130px', size: 118, rot: 8 },
    { src: '/stickers/venado.png', side: 'left', at: '38%', size: 94, rot: -9 },
    { src: '/stickers/arco-volcan-noche.png', side: 'right', at: '66%', size: 70, rot: 10 },
    { src: '/stickers/arco-tucan-flores.png', side: 'bottom', at: '18%', size: 86, rot: -7, mobile: true },
  ],
  comunidad: [
    { src: '/stickers/lapa-postal.png', side: 'left', at: '135px', size: 116, rot: -7 },
    { src: '/stickers/colibri-hibisco.png', side: 'right', at: '34%', size: 94, rot: 10 },
    { src: '/stickers/cafe-tazas.png', side: 'left', at: '66%', size: 72, rot: -9 },
    { src: '/stickers/arco-traje.png', side: 'bottom', at: '76%', size: 84, rot: 8, mobile: true },
  ],
  biodiversidad: [
    { src: '/stickers/morpho-flores.png', side: 'right', at: '135px', size: 124, rot: 9 },
    { src: '/stickers/rana-ojos-rojos.png', side: 'left', at: '36%', size: 94, rot: -10 },
    { src: '/stickers/rana-asomada.png', side: 'right', at: '62%', size: 66, rot: 6 },
    { src: '/stickers/manati.png', side: 'bottom', at: '20%', size: 90, rot: -8, mobile: true },
  ],
  glosario: [
    { src: '/stickers/marimba.png', side: 'left', at: '140px', size: 124, rot: -6 },
    { src: '/stickers/cafe-mano.png', side: 'right', at: '48%', size: 90, rot: 9 },
    { src: '/stickers/orquidea-morada.png', side: 'bottom', at: '70%', size: 66, rot: -11, mobile: true },
  ],
  pasaporte: [
    { src: '/stickers/morpho-azul.png', side: 'right', at: '135px', size: 120, rot: 10 },
    { src: '/stickers/perezoso-siesta.png', side: 'left', at: '44%', size: 98, rot: -8 },
    { src: '/stickers/mono-tronco.png', side: 'right', at: '70%', size: 66, rot: 9 },
    { src: '/stickers/arco-volcan.png', side: 'bottom', at: '34%', size: 84, rot: -6, mobile: true },
  ],
  viajes: [
    { src: '/stickers/arco-perezoso.png', side: 'left', at: '140px', size: 118, rot: -8 },
    { src: '/stickers/tucan-rama.png', side: 'right', at: '50%', size: 72, rot: 9 },
    { src: '/stickers/cafe-verde.png', side: 'bottom', at: '78%', size: 84, rot: 8, mobile: true },
  ],
  'year-review': [
    { src: '/stickers/heliconia.png', side: 'left', at: '145px', size: 122, rot: -9 },
    { src: '/stickers/colibri-rama.png', side: 'bottom', at: '74%', size: 72, rot: 10, mobile: true },
  ],
  notificaciones: [
    { src: '/stickers/rana-rama.png', side: 'right', at: '135px', size: 112, rot: 9 },
    { src: '/stickers/guaria-rosada.png', side: 'bottom', at: '24%', size: 72, rot: -10, mobile: true },
  ],
  ajustes: [
    { src: '/stickers/marimba-amarilla.png', side: 'left', at: '150px', size: 116, rot: -7 },
    { src: '/stickers/lirios-rosados.png', side: 'bottom', at: '76%', size: 70, rot: 11, mobile: true },
  ],
  'editar-perfil': [
    { src: '/stickers/perezoso-rama.png', side: 'left', at: '145px', size: 72, rot: -8 },
    { src: '/stickers/arco-playa-bote.png', side: 'bottom', at: '68%', size: 86, rot: 8, mobile: true },
  ],
  'perfil-usuario': [
    { src: '/stickers/lapa-acuarela.png', side: 'right', at: '135px', size: 114, rot: 9 },
    { src: '/stickers/cafe-taza-doble.png', side: 'bottom', at: '26%', size: 70, rot: -7, mobile: true },
  ],
  publicar: [
    { src: '/stickers/lapa-perfil.png', side: 'right', at: '145px', size: 70, rot: 10 },
    { src: '/stickers/marimba-clasica.png', side: 'bottom', at: '22%', size: 96, rot: -7, mobile: true },
  ],
  'mi-negocio': [
    { src: '/stickers/mono-capuchino.png', side: 'bottom', at: '74%', size: 86, rot: 8, mobile: true },
  ],
  acceso: [
    { src: '/stickers/lapa-tronco.png', side: 'left', at: '22%', size: 96, rot: -9 },
    { src: '/stickers/arco-perezoso-noche.png', side: 'right', at: '68%', size: 82, rot: 9 },
  ],
  ayuda: [
    { src: '/stickers/mono-silueta.png', side: 'bottom', at: '80%', size: 70, rot: 8, mobile: true },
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
      {items.map((item, idx) => {
        const inlinePos = item.side === 'bottom'
          ? { left: item.at }
          : { top: item.at }
        return (
          <img
            key={`${page}-${idx}-${item.src}`}
            src={item.src}
            alt=""
            loading="lazy"
            decoding="async"
            draggable="false"
            data-mobile={item.mobile ? 'keep' : 'hide'}
            className={`rutea-sticker rutea-sticker--side-${item.side}`}
            style={{
              ...inlinePos,
              '--sticker-size': `${item.size}px`,
              '--sticker-rot': `${item.rot}deg`,
            }}
          />
        )
      })}
    </div>
  )
}
