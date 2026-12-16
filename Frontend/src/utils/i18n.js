import BUNDLED_EN from '../data/enTranslations.json'

/* ==========================================================================
   RUTEA · Motor instantáneo de idioma ES ↔ EN (0 ms para interfaz + respaldo)
   Traduce la interfaz completa en un solo frame usando diccionario local
   empaquetado + caché localStorage, y restaura el español original con WeakMap.
   ========================================================================== */

const EXACT_ES_TO_EN = {
  ...BUNDLED_EN,
  // Marca y navegación
  'Bitácora de Costa Rica': 'Costa Rica Travel Journal',
  'Explorar': 'Explore',
  'Mapa vivo': 'Live Map',
  'Pasaporte': 'Passport',
  'Mi pasaporte': 'My Passport',
  'Sellos': 'Stamps',
  'Sellos coleccionables': 'Collectible Stamps',
  'Viajes': 'Trips',
  'Mis viajes': 'My Trips',
  'Planificar viaje': 'Plan Trip',
  'Empezar viaje': 'Start Journey',
  'Comunidad': 'Community',
  'Eventos': 'Events',
  'Eventos culturales': 'Cultural Events',
  'Glosario': 'Glossary',
  'Biodiversidad': 'Biodiversity',
  'Resumen anual': 'Year in Review',
  'Notificaciones': 'Notifications',
  'Ajustes': 'Settings',
  'Configuración': 'Settings',
  'Administración': 'Admin',
  'Panel de administración': 'Admin Panel',
  'Volver a RUTEA': 'Back to RUTEA',
  'Salir': 'Sign Out',
  'Cerrar sesión': 'Sign Out',
  'Iniciar sesión': 'Sign In',
  'INICIAR SESIÓN': 'SIGN IN',
  'Crear mi cuenta gratis': 'Create free account',
  'Ya tengo una cuenta': 'I already have an account',
  'Crear una cuenta': 'Create an account',
  'CREAR LIBRETA': 'CREATE JOURNAL',
  'RECUPERAR': 'RECOVER',
  'Navegación principal': 'Main Navigation',
  'Ayuda y privacidad': 'Help & Privacy',
  'Preguntas frecuentes': 'FAQ',
  'Privacidad': 'Privacy',
  'Portal de negocios': 'Business Portal',
  'Actualizar': 'Refresh',
  'Guardar': 'Save',
  'Guardar cambios': 'Save changes',
  'Guardar preferencias': 'Save preferences',
  'Cancelar': 'Cancel',
  'Cerrar': 'Close',
  'Editar': 'Edit',
  'Eliminar': 'Delete',
  'Buscar': 'Search',
  'Ubicar': 'Locate',
  'Anterior': 'Previous',
  'Siguiente': 'Next',
  'Hoy': 'Today',
  'Mañana': 'Tomorrow',
  'Todos': 'All',
  'Todas': 'All',
  'Gratis': 'Free',
  'Activos': 'Active',
  'Catálogo': 'Catalog',
  'Agenda': 'Schedule',
  'Rutas': 'Routes',
  'Fotos': 'Photos',
  'Para ti': 'For You',
  'Guardados': 'Saved',
  'Guardado': 'Saved',
  'Calendario CR': 'CR Calendar',

  // Landing / Inicio
  'Tu ruta, tu experiencia.': 'Your route, your experience.',
  'Costa Rica, en tu bitácora.': 'Costa Rica, in your journal.',
  'Descubre parques nacionales, playas, sodas y museos con accesibilidad Ley 7600, mapa vivo y sellos coleccionables en tu pasaporte digital.':
    'Discover national parks, beaches, local sodas, and museums with Law 7600 accessibility, live map, and collectible stamps in your digital passport.',
  'Explora las 7 provincias de Costa Rica': 'Explore Costa Rica’s 7 provinces',
  '¿Qué es RUTEA y cómo funciona?': 'What is RUTEA and how does it work?',
  'Una guía viva y gratuita de Costa Rica que une mapa interactivo, accesibilidad Ley 7600, agentes de viaje y un pasaporte digital coleccionable en un solo lugar.':
    'A free living guide to Costa Rica combining an interactive map, Law 7600 accessibility, travel agents, and a collectible digital passport in one place.',
  '7 provincias · 84 cantones': '7 provinces · 84 cantons',
  '535+ destinos': '535+ destinations',
  '126 sellos': '126 stamps',

  // Explorar y Mapa Vivo
  'Adónde ir': 'Where to Go',
  'Explorá Costa Rica sobre el mapa vivo, filtrá por provincia, ecosistema o accesibilidad Ley 7600 y abrí cualquier ficha verificada.':
    'Explore Costa Rica on the live map, filter by province, ecosystem, or Law 7600 accessibility, and open any verified place card.',
  '7 provincias': '7 provinces',
  '84 cantones': '84 cantons',
  '535 destinos documentados': '535 documented destinations',
  'CARTA NÁUTICA & CONTINENTAL': 'NAUTICAL & CONTINENTAL CHART',
  'Centrar CR': 'Center CR',
  'Explorar zona': 'Explore area',
  'Ocultar mapa': 'Hide map',
  'Mostrar mapa': 'Show map',
  'Agente de exploración': 'Exploration Agent',
  'AGENTE DE EXPLORACIÓN': 'EXPLORATION AGENT',
  'Ideas cerca de ti': 'Ideas near you',
  'Activar ubicación': 'Enable location',
  'Dejar de compartir': 'Stop sharing',
  'Personalizar': 'Personalize',
  'Mis gustos': 'My tastes',
  'Personalizar recomendaciones': 'Personalize recommendations',
  'Actualizar mis gustos': 'Update my tastes',
  'Catálogo RUTEA + Google Maps': 'RUTEA Catalog + Google Maps',
  'Explora qué hacer aquí o en otra provincia': 'Explore what to do here or in another province',
  'Activá ubicación o elegí una provincia': 'Enable location or choose a province',
  'Zona': 'Area',
  'Mi ubicación actual': 'My current location',
  'Actividad': 'Activity',
  'Naturaleza y aire libre': 'Nature & outdoors',
  'Cultura e historia': 'Culture & history',
  'Comida': 'Food',
  'Costo': 'Cost',
  'Cualquier costo': 'Any cost',
  'Gratis documentado': 'Documented free',
  'De pago documentado': 'Documented paid',
  'Precio por confirmar': 'Price to confirm',
  'Radio': 'Radius',
  'Buscar opciones': 'Search options',
  'Buscando…': 'Searching…',
  'Ver ficha completa': 'View full card',
  'Cómo llegar': 'Get directions',
  'Registrar visita': 'Log visit',
  'Comparar': 'Compare',
  'Fotografía no disponible': 'Photo not available',
  'Accesibilidad: sin dato': 'Accessibility: no data',
  'Naturaleza': 'Nature',
  'Cultura': 'Culture',
  'Gastronomía': 'Gastronomy',
  'Hospedaje': 'Lodging',
  'Alojamiento': 'Lodging',
  'Restaurante': 'Restaurant',
  '¿Qué te gustaría descubrir en Costa Rica?': 'What would you like to discover in Costa Rica?',
  'Elegí tus intereses para priorizar resultados': 'Pick your interests to prioritize results',
  'Aves y biodiversidad': 'Birds & biodiversity',
  'Comida local': 'Local food',
  'Turismo rural': 'Rural tourism',
  'Actividades gratis': 'Free activities',

  // Pasaporte y Sellos
  'Pasaporte Digital': 'Digital Passport',
  'Coleccionando senderos y amaneceres ticos': 'Collecting Costa Rican trails and sunrises',
  'Editar perfil': 'Edit profile',
  'Conseguidos': 'Earned',
  'Por lograr': 'To unlock',
  'Destinos emblemáticos': 'Iconic Destinations',
  'Territorio nacional': 'National Territory',
  'Selección variada': 'Curated Selection',
  'Álbum de campo': 'Field Album',
  'Nuevo registro de campo': 'New field log',

  // Comunidad y Calendario Viajero
  'Publicar foto': 'Post photo',
  'Compartir ruta': 'Share route',
  'Orden: Más recientes': 'Sort: Most recent',
  'Feriados y eventos CR': 'CR holidays & events',
  'Tu círculo viajero': 'Your travel circle',
  'Destinos en tendencia': 'Trending destinations',
  'Agenda viajera · Costa Rica': 'Traveler Schedule · Costa Rica',
  'Descubrí feriados nacionales, festivales, conciertos y ferias para planear tus próximas rutas.':
    'Discover national holidays, festivals, concerts, and fairs to plan your next routes.',
  'Feriados CR': 'CR Holidays',
  'Festivales': 'Festivals',
  'Conciertos': 'Concerts',
  'Ferias': 'Fairs',
  'Familiar': 'Family',
  'Todas las provincias': 'All provinces',
  'Día seleccionado': 'Selected day',
  'Próximas fechas': 'Upcoming dates',
  'Agenda cercana en Costa Rica': 'Upcoming in Costa Rica',
  'Guardar en mi calendario': 'Add to my calendar',
  'Ver fuente': 'View source',
  'No hay eventos registrados para esta fecha. Tocá otro día marcado o revisá los próximos eventos.':
    'No events recorded for this date. Tap another marked day or check upcoming events.',
  'eventos': 'events',
  'feriados CR': 'CR holidays',
  'gratuitos': 'free',

  // Resumen Anual y Wrapped
  'Resumen Anual de Expedición': 'Annual Expedition Summary',
  'Registro Oficial de Expediciones': 'Official Expedition Log',
  'Solo yo': 'Only me',
  'Amistades': 'Friends',
  'Ver resumen de un amigo': 'View a friend’s summary',
  'Mi resumen': 'My summary',
  'PASE DE EXPEDICIÓN · EDICIÓN LIMITADA': 'EXPEDITION PASS · LIMITED EDITION',
  'Reviví tus rutas, sellos y momentos inolvidables por Costa Rica':
    'Relive your routes, stamps, and unforgettable moments across Costa Rica',
  'Ver mi Wrapped': 'Open my Wrapped',
  'Destinos visitados': 'Destinations visited',
  'Provincias': 'Provinces',
  'Cantones': 'Cantons',
  'Kilómetros estimados': 'Estimated kilometers',
  'FRECUENCIA MENSUAL': 'MONTHLY FREQUENCY',
  'Ritmo de tus viajes por mes': 'Your monthly travel rhythm',
  'DISTRIBUCIÓN': 'DISTRIBUTION',
  'Tu huella por provincia y categoría': 'Your footprint by province & category',
  'Top provincias visitadas': 'Top visited provinces',
  'CARTOGRAFÍA PERSONAL': 'PERSONAL CARTOGRAPHY',
  'Mapa de calor por provincia': 'Province heat map',
  'Menor actividad': 'Lower activity',
  'Mayor intensidad': 'Higher intensity',
  'Visitas': 'Visits',
  'Sin visitas aún': 'No visits yet',

  // Panel Admin
  'Consola privada · Rol administrador': 'Private Console · Administrator Role',
  'Administración de RUTEA': 'RUTEA Administration',
  'General': 'General',
  'Resumen': 'Overview',
  'Calidad del catálogo': 'Catalog Quality',
  'Lugares': 'Places',
  'Insignias': 'Badges',
  'Usuarios': 'Users',
  'Reseñas': 'Reviews',
  'Sistema': 'System',
  'Moderación': 'Moderation',
  'Auditoría': 'Audit',
  'Integraciones': 'Integrations',
  'Bitácora admin': 'Admin Log',
  'Exportar datos': 'Export Data',
  'Administrador': 'Administrator',
  'Consola privada': 'Private Console',
  'Lugares documentados': 'Documented places',
  'Sellos e insignias': 'Stamps & badges',
  'Viajes activos': 'Active trips',
  'Reportes pendientes': 'Pending reports',
  'Al día': 'Up to date',
  'Requiere revisión': 'Needs review',
  'Evolución de visitas mensuales': 'Monthly visits trend',
  'Tendencia de actividad registrada en el pasaporte digital': 'Activity trend recorded in the digital passport',
  'Tendencia en vivo': 'Live trend',
  'Distribución de cuentas por rol': 'Account distribution by role',
  'Viajeros, negocios, moderadores y administradores': 'Travelers, businesses, moderators, and admins',
  'Cuentas': 'Accounts',
  'Viajeros': 'Travelers',
  'Negocios': 'Businesses',
  'Moderadores': 'Moderators',
  'Auditores': 'Auditors',
  'Lugares más consultados': 'Most viewed places',
  'Destinos con mayor volumen de consultas en RUTEA': 'Destinations with highest traffic in RUTEA',
  'Búsquedas frecuentes': 'Frequent searches',
  'Términos más buscados por los viajeros': 'Most searched terms by travelers',
  'Global': 'Overall',
  'Gestionar lugares': 'Manage places',
  'Abrir moderación': 'Open moderation',
  'Nuevo registro': 'New record',
  'Nuevo evento': 'New event',
  'Sincronizar': 'Sync',
  'Calendario de eventos en Costa Rica': 'Costa Rica Events Calendar',
  'Actividades este mes': 'Activities this month',
  'Feriados oficiales': 'Official holidays',
  'Entrada gratuita': 'Free entry',
  'Agenda cercana': 'Upcoming schedule',
  'Próximos en Costa Rica': 'Upcoming in Costa Rica',
  'Programar evento este día': 'Schedule event on this day',
  'No hay eventos registrados para esta fecha.': 'No events scheduled for this date.',

  // Ajustes y Menú
  'Apariencia': 'Appearance',
  'Modo oscuro': 'Dark mode',
  'Modo claro': 'Light mode',
  'Tamaño de texto': 'Text size',
  'Normal': 'Normal',
  'Grande': 'Large',
  'Extra': 'Extra',
  'Idioma': 'Language',
  'Decoraciones festivas': 'Holiday decorations',
  'Sonidos': 'Sounds',
  'Reducir movimiento': 'Reduce motion',
  'Cursor personalizado': 'Custom cursor',
  'Abrir ajustes completos': 'Open full settings',

  // Días y meses
  'Lun': 'Mon', 'Mar': 'Tue', 'Mié': 'Wed', 'Jue': 'Thu', 'Vie': 'Fri', 'Sáb': 'Sat', 'Dom': 'Sun',
  'Ene': 'Jan', 'Feb': 'Feb', 'Abr': 'Apr', 'May': 'May', 'Jun': 'Jun',
  'Jul': 'Jul', 'Ago': 'Aug', 'Sep': 'Sep', 'Oct': 'Oct', 'Nov': 'Nov', 'Dic': 'Dec',
  'Enero': 'January', 'Febrero': 'February', 'Marzo': 'March', 'Abril': 'April',
  'Mayo': 'May', 'Junio': 'June', 'Julio': 'July', 'Agosto': 'August',
  'Septiembre': 'September', 'Octubre': 'October', 'Noviembre': 'November', 'Diciembre': 'December',
}

const PATTERN_RULES = [
  [/^Mapa vivo de destinos \((\d+)\)$/, 'Live destination map ($1)'],
  [/^(\d+) lugares sincronizados$/, '$1 synced places'],
  [/^(\d+)% de tu meta anual$/, '$1% of your annual goal'],
  [/^(\d+)% del país$/, '$1% of the country'],
  [/^(\d+)% explorados$/, '$1% explored'],
  [/^Tu RUTEA Wrapped (\d{4}) está listo$/, 'Your RUTEA Wrapped $1 is ready'],
  [/^Mes pico: (.+) \((\d+) visitas?\)$/, 'Peak month: $1 ($2 visits)'],
  [/^Destacada: (.+)$/, 'Featured: $1'],
  [/^En (\d+) días$/, 'In $1 days'],
  [/^Hace (\d+) d$/, '$1 d ago'],
  [/^(\d+) amigos$/, '$1 friends'],
  [/^Mostrando (\d+)–(\d+) de (\d+) (.+)$/, 'Showing $1–$2 of $3 $4'],
  [/^Lugares \((\d+)\)$/, 'Places ($1)'],
  [/^Sellos coleccionables \((\d+)\)$/, 'Collectible Stamps ($1)'],
  [/^Insignias \((\d+)\)$/, 'Badges ($1)'],
  [/^Eventos culturales \((\d+)\)$/, 'Cultural Events ($1)'],
  [/^Glosario \((\d+)\)$/, 'Glossary ($1)'],
  [/^Cuentas de usuario \((\d+)\)$/, 'User accounts ($1)'],
  [/^Viajes de la comunidad \((\d+)\)$/, 'Community trips ($1)'],
  [/^Qué pasa en Costa Rica en ([A-Za-záéíóúÁÉÍÓÚ]+) (\d{4})$/, 'What’s happening in Costa Rica in $1 $2'],
  [/^Buscar en (.+)…$/, 'Search in $1…'],
  [/^Verificación editorial de (\d+) fichas\.$/, 'Editorial verification of $1 entries.'],
  [/^(\d+) de (\d+) fichas ubicadas en mapa$/, '$1 of $2 entries located on map'],
  [/^(\d+) de (\d+) fichas revisadas$/, '$1 of $2 entries reviewed'],
  [/^(\d+) de (\d+) fichas respaldadas$/, '$1 of $2 entries backed by sources'],
  [/^(\d+) paradas$/, '$1 stops'],
  [/^(\d+) vistas$/, '$1 views'],
  [/^(\d+) registros$/, '$1 records'],
  [/^(\d+) pendientes$/, '$1 pending'],
  [/^(\d+) reportes · (.+)$/, '$1 reports · $2'],
  [/^Mis fotos publicadas \((\d+)\)$/, 'My published photos ($1)'],
  [/^Todos \((\d+)\)$/, 'All ($1)'],
  [/^Emblemáticos \((\d+)\)$/, 'Iconic ($1)'],
  [/^Exploración \((\d+)\)$/, 'Exploration ($1)'],
  [/^Naturaleza \((\d+)\)$/, 'Nature ($1)'],
  [/^Clima \((\d+)\)$/, 'Weather ($1)'],
  [/^Movimiento \((\d+)\)$/, 'Movement ($1)'],
  [/^Fauna \((\d+)\)$/, 'Wildlife ($1)'],
  [/^Compañía \((\d+)\)$/, 'Company ($1)'],
  [/^Gastronomía \((\d+)\)$/, 'Gastronomy ($1)'],
  [/^Cultura \((\d+)\)$/, 'Culture ($1)'],
  [/^Transporte \((\d+)\)$/, 'Transport ($1)'],
  [/^Especiales \((\d+)\)$/, 'Special ($1)'],
  [/^Secretos \((\d+)\)$/, 'Secret ($1)'],
  [/^Sostenibilidad \((\d+)\)$/, 'Sustainability ($1)'],
  [/^Ley 7600 \((\d+)\)$/, 'Law 7600 ($1)'],
  [/^en (\d{4})$/, 'in $1'],
  [/^\/ (\d+) meta$/, '/ $1 goal'],
  [/^Ideas en (.+)$/, 'Ideas in $1'],
]

const originalTextMap = new WeakMap()
const originalAttrMap = new WeakMap()
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA'])
const CACHE_STORAGE_KEY = 'rutea-i18n-en-v2'
const MAX_LOCAL_CACHE = 2500

const UNTRANSLATABLE_EXACT = new Set([
  'RUTEA', 'CR', 'ES', 'EN', 'CSV', 'API', 'APIs', 'GPS', 'UV', 'km', 'ms',
  'San José', 'Alajuela', 'Cartago', 'Heredia', 'Guanacaste', 'Puntarenas', 'Limón',
  'OpenStreetMap', 'Google Maps', 'Open-Meteo', 'RECOPE', 'SINAC', 'MCJ', 'BCCR', 'Nager.Date',
])

let currentLang = 'es'
let observer = null
let pendingFrame = 0
let flushTimer = 0
let prewarmTimer = 0
let dynamicCache = loadDynamicCache()
const pendingRemoteSet = new Set()
const inFlightSet = new Set()

function loadDynamicCache() {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function persistDynamicCache() {
  try {
    const keys = Object.keys(dynamicCache)
    if (keys.length > MAX_LOCAL_CACHE) {
      const trimmed = {}
      keys.slice(keys.length - MAX_LOCAL_CACHE).forEach((k) => { trimmed[k] = dynamicCache[k] })
      dynamicCache = trimmed
    }
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(dynamicCache))
  } catch {
    // Ignore storage quota errors
  }
}

function needsRemoteTranslation(trimmed) {
  if (!trimmed || trimmed.length < 2 || trimmed.length > 580) return false
  if (UNTRANSLATABLE_EXACT.has(trimmed)) return false
  if (Object.hasOwn(dynamicCache, trimmed)) return false
  if (!/[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/.test(trimmed)) return false
  // Skip pure emails, URLs, coordinates, dates, handles, codes
  if (/^https?:\/\//i.test(trimmed)) return false
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return false
  if (/^[0-9.,°º\s+\-/:%#NWES()km]+$/i.test(trimmed)) return false
  if (/^#?[A-Z0-9_-]{2,18}$/.test(trimmed) && !/[aeiouáéíóú]/i.test(trimmed)) return false
  return true
}

function scheduleRemoteFlush(immediate = false) {
  if (flushTimer) {
    if (!immediate) return
    window.clearTimeout(flushTimer)
    flushTimer = 0
  }
  flushTimer = window.setTimeout(() => {
    flushTimer = 0
    void flushRemoteTranslations()
  }, immediate ? 0 : 20)
}

async function flushRemoteTranslations() {
  if (pendingRemoteSet.size === 0) return
  const allQueued = [...pendingRemoteSet].filter((item) => !inFlightSet.has(item) && !Object.hasOwn(dynamicCache, item))
  pendingRemoteSet.clear()
  if (allQueued.length === 0) return

  const batchSize = 55
  const batches = []
  for (let i = 0; i < allQueued.length; i += batchSize) {
    batches.push(allQueued.slice(i, i + batchSize))
  }

  // Run up to 3 batches in parallel for maximum speed
  const runBatch = async (batch) => {
    batch.forEach((item) => inFlightSet.add(item))
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts: batch, target: 'en' }),
      })
      if (!res.ok) return false
      const data = await res.json()
      const map = data?.translations || {}
      let changed = false
      for (const orig of batch) {
        const translated = map[orig]
        if (typeof translated === 'string' && translated.trim()) {
          dynamicCache[orig] = translated.trim()
          changed = true
        }
      }
      if (changed) {
        persistDynamicCache()
        if (currentLang === 'en' && document.body) {
          translateSubtree(document.body, 'en', false)
        }
      }
      return changed
    } catch {
      return false
    } finally {
      batch.forEach((item) => inFlightSet.delete(item))
    }
  }

  for (let i = 0; i < batches.length; i += 3) {
    await Promise.all(batches.slice(i, i + 3).map(runBatch))
  }
}

/**
 * Escanea silenciosamente la vista actual en español y precarga las traducciones
 * al inglés en memoria/localStorage para que al pulsar EN el cambio sea 0 ms.
 */
export function prewarmEnglishCache() {
  if (typeof document === 'undefined' || !document.body) return
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    const parent = node.parentElement
    if (!shouldSkipElement(parent)) {
      const trimmed = (node.nodeValue || '').trim()
      if (trimmed && !EXACT_ES_TO_EN[trimmed] && needsRemoteTranslation(trimmed)) {
        pendingRemoteSet.add(trimmed)
      }
    }
    node = walker.nextNode()
  }
  document.body.querySelectorAll('[placeholder], [title]').forEach((el) => {
    if (shouldSkipElement(el)) return
    for (const attr of ['placeholder', 'title']) {
      const val = (el.getAttribute(attr) || '').trim()
      if (val && !EXACT_ES_TO_EN[val] && needsRemoteTranslation(val)) {
        pendingRemoteSet.add(val)
      }
    }
  })
  if (pendingRemoteSet.size > 0) {
    scheduleRemoteFlush(true)
  }
}

function schedulePrewarm() {
  if (currentLang !== 'es') return
  if (prewarmTimer) window.clearTimeout(prewarmTimer)
  prewarmTimer = window.setTimeout(() => {
    prewarmTimer = 0
    if (currentLang === 'es') prewarmEnglishCache()
  }, 350)
}

export function translateText(raw, queueRemote = true) {
  if (!raw || typeof raw !== 'string') return raw
  const trimmed = raw.replace(/\s+/g, ' ').trim()
  if (!trimmed) return raw

  let translated = EXACT_ES_TO_EN[trimmed] || dynamicCache[trimmed]
  if (!translated) {
    for (const [regex, replacement] of PATTERN_RULES) {
      if (regex.test(trimmed)) {
        translated = trimmed.replace(regex, replacement)
        break
      }
    }
  }
  if (!translated) {
    if (queueRemote && needsRemoteTranslation(trimmed)) {
      pendingRemoteSet.add(trimmed)
      scheduleRemoteFlush(currentLang === 'en')
    }
    return raw
  }
  const leading = raw.match(/^\s*/)?.[0] || ''
  const trailing = raw.match(/\s*$/)?.[0] || ''
  return `${leading}${translated}${trailing}`
}

function shouldSkipElement(el) {
  if (!el) return true
  if (SKIP_TAGS.has(el.tagName)) return true
  if (el.closest?.('[data-no-translate="true"]')) return true
  return false
}

function applyToTextNode(node, lang, queueRemote = true) {
  const parent = node.parentElement
  if (shouldSkipElement(parent)) return

  if (lang === 'en') {
    const current = node.nodeValue
    if (!current || !current.trim()) return
    const saved = originalTextMap.get(node)
    const source = saved && translateText(saved, false) === current ? saved : current
    if (!originalTextMap.has(node) || (saved && translateText(saved, false) !== current)) {
      originalTextMap.set(node, source)
    }
    const next = translateText(source, queueRemote)
    if (next !== current) {
      node.nodeValue = next
    }
  } else {
    const original = originalTextMap.get(node)
    if (original !== undefined && node.nodeValue !== original) {
      node.nodeValue = original
    }
  }
}

function applyToElementAttrs(el, lang, queueRemote = true) {
  if (shouldSkipElement(el)) return
  const attrs = ['placeholder', 'title']
  for (const attr of attrs) {
    const val = el.getAttribute?.(attr)
    if (!val) continue
    let map = originalAttrMap.get(el)
    if (!map) {
      map = {}
      originalAttrMap.set(el, map)
    }
    if (lang === 'en') {
      const source = map[attr] && translateText(map[attr], false) === val ? map[attr] : val
      map[attr] = source
      const next = translateText(source, queueRemote)
      if (next !== val) el.setAttribute(attr, next)
    } else if (map[attr] !== undefined && val !== map[attr]) {
      el.setAttribute(attr, map[attr])
    }
  }
}

function translateSubtree(root, lang, queueRemote = true) {
  if (!root || typeof document === 'undefined') return
  if (root.nodeType === Node.TEXT_NODE) {
    applyToTextNode(root, lang, queueRemote)
    return
  }
  if (root.nodeType === Node.ELEMENT_NODE) {
    applyToElementAttrs(root, lang, queueRemote)
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    applyToTextNode(node, lang, queueRemote)
    node = walker.nextNode()
  }
  if (root.querySelectorAll) {
    const withAttrs = root.querySelectorAll('[placeholder], [title]')
    withAttrs.forEach((el) => applyToElementAttrs(el, lang, queueRemote))
  }
}

function ensureObserver() {
  if (observer || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return
  const target = document.body || document.documentElement
  if (!target) return
  observer = new MutationObserver(() => {
    if (currentLang === 'es') {
      schedulePrewarm()
      return
    }
    if (pendingFrame) return
    pendingFrame = window.requestAnimationFrame(() => {
      pendingFrame = 0
      if (currentLang === 'en') {
        translateSubtree(document.body, 'en')
      }
    })
  })
  observer.observe(target, {
    childList: true,
    subtree: true,
    characterData: true,
  })
}

export function applyAppLanguage(lang) {
  const normalized = lang === 'en' ? 'en' : 'es'
  currentLang = normalized
  if (typeof document === 'undefined') return normalized

  document.documentElement.lang = normalized === 'en' ? 'en' : 'es-CR'
  document.documentElement.setAttribute('data-lang', normalized)

  const run = () => {
    ensureObserver()
    translateSubtree(document.body, normalized)
    if (normalized === 'es') {
      schedulePrewarm()
    }
  }

  if (document.body) {
    run()
  } else {
    window.addEventListener('DOMContentLoaded', run, { once: true })
  }
  return normalized
}
