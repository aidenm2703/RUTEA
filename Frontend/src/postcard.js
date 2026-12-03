import { catalogPhoto } from './media'

async function decodeImage(source) {
  if (!source) return null
  const image = new Image()
  image.src = source
  try { await image.decode(); return image } catch { return null }
}

function writeTitle(context, label, maxWidth) {
  context.font = '700 64px Georgia, serif'
  const words = label.split(' ')
  const lines = ['']
  for (const word of words) {
    const next = [lines.at(-1), word].filter(Boolean).join(' ')
    if (lines.at(-1) && context.measureText(next).width > maxWidth) lines.push(word)
    else lines[lines.length - 1] = next
  }
  lines.slice(0, 2).forEach((line, index) => {
    const text = index === 1 && lines.length > 2 ? line + '…' : line
    context.fillText(text, 64, 577 + index * 66, maxWidth)
  })
  return lines.length > 1 ? 698 : 642
}

export async function downloadPostcard({ label, date, slug }) {
  const photo = catalogPhoto(slug)
  const image = await decodeImage(photo?.src)
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 800
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Tu navegador no puede crear la postal.')
  ctx.fillStyle = '#142f28'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (image) {
    const ratio = Math.max(952 / image.naturalWidth, 400 / image.naturalHeight)
    const width = image.naturalWidth * ratio
    const height = image.naturalHeight * ratio
    ctx.save()
    ctx.beginPath()
    ctx.rect(64, 66, 952, 400)
    ctx.clip()
    ctx.drawImage(image, 64 + (952 - width) / 2, 66 + (400 - height) / 2, width, height)
    ctx.restore()
  } else {
    ctx.strokeStyle = '#8db48c'
    ctx.lineWidth = 3
    for (const radius of [84, 120, 158]) {
      ctx.beginPath()
      ctx.arc(540, 260, radius, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.fillStyle = '#f3d889'
    ctx.font = '700 54px Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('RUTEA', 540, 280)
    ctx.textAlign = 'left'
  }
  ctx.fillStyle = '#fff9e6'
  const next = writeTitle(ctx, label, 952)
  ctx.font = '500 28px Inter, sans-serif'
  ctx.fillText('Costa Rica · ' + date, 64, next)
  ctx.fillStyle = '#f3d889'
  ctx.font = '500 17px Inter, sans-serif'
  const credit = image ? 'Foto: ' + photo.author + ' · ' + photo.license + ' · ' + photo.source : 'RUTEA · Bitácora de Costa Rica'
  ctx.fillText(credit, 64, 754, 952)
  const file = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!file) throw new Error('No se pudo crear la postal.')
  const output = URL.createObjectURL(file)
  const download = document.createElement('a')
  download.href = output
  download.download = 'rutea-postal-' + date + '.png'
  download.click()
  setTimeout(() => URL.revokeObjectURL(output), 1000)
}

export function downloadStampPng(svgElement, filenameBase = 'sello-rutea') {
  if (!svgElement) return
  const serializer = new XMLSerializer()
  const svgString = serializer.serializeToString(svgElement)
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 640
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#F5EBDD'
      ctx.fillRect(0, 0, 640, 640)
      ctx.drawImage(img, 40, 40, 560, 560)
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return
        const pngUrl = URL.createObjectURL(pngBlob)
        const a = document.createElement('a')
        a.href = pngUrl
        a.download = `${filenameBase.replace(/[^a-z0-9-]/gi, '-').toLowerCase()}.png`
        a.click()
        setTimeout(() => URL.revokeObjectURL(pngUrl), 1000)
      }, 'image/png')
    }
    URL.revokeObjectURL(url)
  }
  img.src = url
}
