const EMBLEMATIC_SLUGS = new Set([
  'teatro-nacional-san-jose',
  'museo-nacional-san-jose',
  'museo-de-arte-costarricense',
  'museo-historico-cultural-juan-santamaria-alajuela',
  'museo-de-cultura-popular-santa-lucia-de-barva',
  'volcan-poas-poas',
  'volcan-irazu-cartago',
  'volcan-turrialba',
  'rincon-de-la-vieja-sector-las-pailas',
  'parque-nacional-cahuita-talamanca',
  'parque-nacional-carara',
  'manuel-antonio',
  'tortuguero',
  'monumento-guayabo',
  'sitio-museo-finca-6-palmar-sur-de-osa',
  'fortin-heredia',
  'jardin-botanico-lankester',
  'orosi-paraiso',
  'centro-de-nicoya',
  'puerto-limon',
  'mercado-de-puntarenas-ciudad-de-puntarenas',
  'el-avion-manuel-antonio',
  'ruta-de-cafe-en-heredia',
])

const EMBLEMATIC_NAME_PATTERN = /\b(parque nacional|monumento nacional|reserva biologica|volcan |teatro nacional|museo nacional|museo del jade|museo de arte costarricense|jardin botanico lankester|fortin de heredia|finca 6|catarata la fortuna|rio celeste|bosque nuboso monteverde|basilica de los angeles|isla tortuga|corcovado|arenal|poas|irazu|manuel antonio|tortuguero|cahuita|carara|guayabo|rincon de la vieja)\b/i

export function isEmblematicPlace(place) {
  if (!place) return false
  if (EMBLEMATIC_SLUGS.has(place.slug)) return true
  if (place.evidence_kind === 'editorial' && ['nature', 'culture'].includes(place.category)) return true
  const normName = String(place.name || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
  return EMBLEMATIC_NAME_PATTERN.test(normName)
}
