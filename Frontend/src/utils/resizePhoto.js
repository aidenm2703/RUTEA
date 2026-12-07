export async function resizePhoto(file, maxChars = 110000) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Elige una foto JPG, PNG o WebP.')
  }
  if (file.size > 8 * 1024 * 1024) throw new Error('La foto debe pesar menos de 8 MB.')
  const source = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 1400 / Math.max(source.width, source.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(source.width * scale))
    canvas.height = Math.max(1, Math.round(source.height * scale))
    const context = canvas.getContext('2d')
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
    for (let quality = 0.82; quality >= 0.3; quality -= 0.08) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      if (dataUrl.length <= maxChars) return dataUrl
    }
    throw new Error('No se pudo comprimir la imagen lo suficiente. Prueba con una foto más pequeña.')
  } finally {
    source.close()
  }
}
