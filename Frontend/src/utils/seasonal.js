// Temporada festiva activa según la fecha local del navegador.
// - Navidad: 1 al 19 de diciembre
// - Fin de año: 30 y 31 de diciembre, y 1 de enero
// Fuera de esas fechas devuelve null (sin decoración).
export function getActiveSeason(date = new Date()) {
  const month = date.getMonth() // 0 = enero, 11 = diciembre
  const day = date.getDate()

  if (month === 11 && day >= 1 && day <= 19) return 'christmas'
  if ((month === 11 && day >= 30) || (month === 0 && day === 1)) return 'newyear'
  return null
}
