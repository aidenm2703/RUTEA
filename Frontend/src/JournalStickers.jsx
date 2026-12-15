import './JournalStickers.css'

/**
 * 51 stickers troquelados únicos (cero repeticiones entre vistas),
 * colocados ESTRICTAMENTE fuera del área de lectura (en los márgenes externos
 * del escritorio a la izquierda, derecha y debajo de la libreta) para nunca
 * tapar texto, tarjetas ni botones en ningún tamaño de pantalla.
 */
const PAGE_STICKERS = {
  landing: [
    { src: '/stickers/costa-rica.png', side: 'left', at: '14%', size: 164, rot: -8 },
    { src: '/stickers/colibri-flor.png', side: 'right', at: '29%', size: 80, rot: 12, half: true },
    { src: '/stickers/arco-carreta.png', side: 'left', at: '54%', size: 112, rot: -7 },
    { src: '/stickers/guaria-morada.png', side: 'right', at: '76%', size: 72, rot: 13, half: true },
    { src: '/stickers/perezoso-tierno.png', side: 'bottom', at: '16%', size: 118, rot: 7, mobile: true },
  ],
  inicio: [
    { src: '/stickers/arco-volcan-sol.png', side: 'right', at: '34%', size: 152, rot: 8 },
    { src: '/stickers/cafe-arco.png', side: 'left', at: '68%', size: 102, rot: -9, half: true },
    { src: '/stickers/colibri-vuelo.png', side: 'bottom', at: '58%', size: 74, rot: -10, mobile: true },
  ],
  explorar: [
    { src: '/stickers/tucanes.png', side: 'left', at: '6%', size: 162, rot: -8 },
    { src: '/stickers/rana-salto.png', side: 'right', at: '41%', size: 70, rot: 12, half: true },
    { src: '/stickers/lapa-roja.png', side: 'left', at: '49%', size: 108, rot: -9, half: true },
    { src: '/stickers/arco-tucan.png', side: 'right', at: '83%', size: 104, rot: 8 },
    { src: '/stickers/arco-atardecer.png', side: 'bottom', at: '79%', size: 114, rot: -6, mobile: true },
  ],
  postales: [
    { src: '/stickers/arco-bandera.png', side: 'right', at: '56%', size: 152, rot: 8 },
    { src: '/stickers/venado.png', side: 'left', at: '22%', size: 108, rot: -9, half: true },
    { src: '/stickers/arco-volcan-noche.png', side: 'right', at: '84%', size: 74, rot: 10, half: true },
    { src: '/stickers/arco-tucan-flores.png', side: 'bottom', at: '12%', size: 108, rot: -7, mobile: true },
  ],
  comunidad: [
    { src: '/stickers/lapa-postal.png', side: 'left', at: '31%', size: 148, rot: -7 },
    { src: '/stickers/colibri-hibisco.png', side: 'right', at: '14%', size: 108, rot: 10 },
    { src: '/stickers/cafe-tazas.png', side: 'left', at: '79%', size: 78, rot: -9, half: true },
    { src: '/stickers/arco-traje.png', side: 'bottom', at: '44%', size: 106, rot: 8, mobile: true },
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
    { src: '/stickers/morpho-azul.png', side: 'right', at: '8%', size: 156, rot: 10 },
    { src: '/stickers/perezoso-siesta.png', side: 'left', at: '38%', size: 112, rot: -8 },
    { src: '/stickers/mono-tronco.png', side: 'right', at: '64%', size: 70, rot: 9, half: true },
    { src: '/stickers/arco-volcan.png', side: 'bottom', at: '51%', size: 106, rot: -6, mobile: true },
  ],
  viajes: [
    { src: '/stickers/arco-perezoso.png', side: 'left', at: '58%', size: 150, rot: -8 },
    { src: '/stickers/cafe-verde.png', side: 'bottom', at: '82%', size: 106, rot: 8, mobile: true },
  ],
  'year-review': [
    { src: '/stickers/heliconia.png', side: 'right', at: '46%', size: 158, rot: 9 },
    { src: '/stickers/colibri-rama.png', side: 'bottom', at: '19%', size: 80, rot: -10, half: true, mobile: true },
  ],
  notificaciones: [
    { src: '/stickers/rana-rama.png', side: 'left', at: '26%', size: 146, rot: -9 },
    { src: '/stickers/guaria-rosada.png', side: 'right', at: '74%', size: 80, rot: 10, half: true, mobile: false },
  ],
  ajustes: [
    { src: '/stickers/marimba-amarilla.png', side: 'right', at: '62%', size: 150, rot: 7 },
    { src: '/stickers/lirios-rosados.png', side: 'bottom', at: '36%', size: 76, rot: 11, half: true, mobile: true },
  ],
  'editar-perfil': [
    { src: '/stickers/perezoso-rama.png', side: 'left', at: '72%', size: 78, rot: -8, half: true },
    { src: '/stickers/arco-playa-bote.png', side: 'bottom', at: '67%', size: 112, rot: 8, mobile: true },
  ],
  'perfil-usuario': [
    { src: '/stickers/lapa-acuarela.png', side: 'right', at: '31%', size: 146, rot: 9 },
    { src: '/stickers/cafe-taza-doble.png', side: 'bottom', at: '15%', size: 76, rot: -7, half: true, mobile: true },
  ],
  publicar: [
    { src: '/stickers/marimba-clasica.png', side: 'bottom', at: '62%', size: 118, rot: -7, mobile: true },
  ],
  'mi-negocio': [
    { src: '/stickers/mono-capuchino.png', side: 'left', at: '48%', size: 110, rot: -8, mobile: false },
  ],
  acceso: [
    { src: '/stickers/lapa-perfil.png', side: 'left', at: '18%', size: 96, rot: -9, half: true },
    { src: '/stickers/arco-perezoso-noche.png', side: 'right', at: '74%', size: 98, rot: 9 },
  ],
  ayuda: [
    { src: '/stickers/mono-silueta.png', side: 'right', at: '54%', size: 82, rot: 8, half: true, mobile: false },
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
              '--sticker-inset': item.half ? '50%' : '25%',
            }}
          />
        )
      })}
    </div>
  )
}
