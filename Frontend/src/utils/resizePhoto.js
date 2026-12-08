export async function resizePhoto(file, maxChars = 180000) {
  if (!file || (file.type && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
    throw new Error('Elige una foto JPG, PNG o WebP.')
  }
  if (file.size > 15 * 1024 * 1024) throw new Error('La foto debe pesar menos de 15 MB.')

  const source = await createImageBitmap(file)
  try {
    const dimensions = [1400, 1080, 800, 560, 360]
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')

    for (const maxDim of dimensions) {
      const scale = Math.min(1, maxDim / Math.max(source.width, source.height))
      canvas.width = Math.max(1, Math.round(source.width * scale))
      canvas.height = Math.max(1, Math.round(source.height * scale))
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.drawImage(source, 0, 0, canvas.width, canvas.height)

      for (let quality = 0.86; quality >= 0.34; quality -= 0.1) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        if (dataUrl.length <= maxChars) return dataUrl
      }
    }

    // Último recurso garantizado a baja escala para que nunca falle por tamaño
    return canvas.toDataURL('image/jpeg', 0.3)
  } finally {
    source.close()
  }
}
