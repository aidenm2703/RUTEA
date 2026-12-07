const day = (year, month, date) => new Date(Date.UTC(year, month - 1, date))

function easterSunday(year) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const date = ((h + l - 7 * m + 114) % 31) + 1
  return day(year, month, date)
}

function toISO(date) { return date.toISOString().slice(0, 10) }
function offset(date, days) { const next = new Date(date); next.setUTCDate(next.getUTCDate() + days); return next }

export function holidaysForYear(year) {
  const easter = easterSunday(year)
  const entries = [
    [day(year, 1, 1), 'Año Nuevo', '✨', 'gold', 'Celebra el inicio del año con una caminata suave por un parque nacional.'],
    [day(year, 4, 11), 'Día de Juan Santamaría', '🔥', 'historic', 'Visita el Museo Histórico Cultural Juan Santamaría en Alajuela.'],
    [offset(easter, -3), 'Jueves Santo', '🌊', 'summer', 'Planea una parada de descanso en una playa o sitio natural abierto.'],
    [offset(easter, -2), 'Viernes Santo', '🏖️', 'summer', 'Busca una actividad tranquila y confirma horarios antes de viajar.'],
    [day(year, 7, 25), 'Anexión del Partido de Nicoya', '🎶', 'guanacaste', 'Explora Nicoya o Santa Cruz y busca actividades de marimba y cultura chorotega.'],
    [day(year, 8, 2), 'Día de la Virgen de los Ángeles', '🕊️', 'celeste', 'Planifica una visita a la Basílica de los Ángeles en Cartago.'],
    [day(year, 8, 15), 'Día de la Madre', '💐', 'rose', 'Organiza una salida familiar a un jardín, mirador o restaurante local.'],
    [day(year, 9, 15), 'Día de la Independencia', '🏮', 'tricolor', 'Visita un centro histórico y disfruta faroles o actividades cívicas.'],
    [day(year, 10, 12), 'Día de las Culturas', '🌎', 'culture', 'Explora un museo o una experiencia cultural de una comunidad local.'],
    [day(year, 10, 31), 'Mascarada tradicional y Halloween', '🎭', 'masquerade', 'Busca mascaradas tradicionales en Barva, Escazú u otra comunidad.'],
    [day(year, 12, 1), 'Abolición del Ejército y Resumen Anual RUTEA', '🕊️', 'peace', 'Abre tu Resumen Anual RUTEA y visita un espacio cultural o natural.'],
    [day(year, 12, 24), 'Nochebuena', '🎄', 'christmas', 'Planea un paseo corto y consulta horarios especiales de temporada.'],
    [day(year, 12, 25), 'Navidad', '🎁', 'christmas', 'Disfruta una caminata tranquila y respeta los horarios festivos.'],
    [day(year, 12, 31), 'Fin de año', '🎆', 'gold', 'Cierra el año con un mirador o paseo seguro cerca de tu comunidad.'],
  ]
  return Object.fromEntries(entries.map(([date, name, icon, tone, suggestion]) => [toISO(date), { name, icon, tone, suggestion }]))
}

export { easterSunday }
