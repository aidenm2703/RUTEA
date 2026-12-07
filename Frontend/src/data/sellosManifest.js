// Catálogo oficial de 126 sellos RUTEA organizados por lámina (Sellos/)

export const STAMP_COLLECTIONS = [
  { slug: 'destinos-territorio', label: 'Destinos emblemáticos', group: 'lugar', count: 10 },
  { slug: 'territorio-viaje', label: 'Territorio nacional', group: 'territorio', count: 9 },
  { slug: 'filatelicos', label: 'Selección variada', group: 'lugar', count: 11 },
  { slug: 'exploracion-fauna', label: 'Exploración, movimiento y fauna', group: 'actividad', count: 12 },
  { slug: 'gastronomia-cultura', label: 'Gastronomía, cultura, arte y música', group: 'gastronomia', count: 12 },
  { slug: 'retos-secretos', label: 'Compañía, retos y sellos secretos', group: 'comunidad', count: 12 },
  { slug: 'clima-transporte', label: 'Clima, transporte y sostenibilidad', group: 'viaje', count: 12 },
  { slug: 'exploracion-ecosistemas', label: 'Exploración, horarios y ecosistemas', group: 'actividad', count: 12 },
  { slug: 'clima-movimiento', label: 'Clima y movimiento', group: 'viaje', count: 11 },
  { slug: 'fauna-gastronomia', label: 'Fauna, viajes y gastronomía', group: 'gastronomia', count: 13 },
  { slug: 'cultura-sostenibilidad', label: 'Cultura, hitos y sostenibilidad', group: 'actividad', count: 12 },
]

function buildEntries(collection, collectionLabel, group, items) {
  return items.map(([num, title, subtitle]) => {
    const padded = String(num).padStart(2, '0')
    return {
      id: `${collection}-${padded}`,
      src: `/sellos/${collection}/sello-${padded}.png`,
      collection,
      collectionLabel,
      group,
      title,
      subtitle,
    }
  })
}

export const CUSTOM_STAMPS = [
  // Lámina 10: Destinos emblemáticos de Costa Rica y territorio
  ...buildEntries('destinos-territorio', 'Destinos emblemáticos', 'lugar', [
    [1, 'El Fortín de Heredia', 'Heredia · Patrimonio histórico'],
    [2, 'P.N. Manuel Antonio', 'Puntarenas · Bosque y playa'],
    [3, 'Teatro Nacional', 'San José · Joya arquitectónica'],
    [4, 'Volcán Poás', 'Alajuela · Cráter activo'],
    [5, '5 Cantones', '5 cantones diferentes'],
    [6, 'Monumento Guayabo', 'Cartago · Sitio arqueológico'],
    [7, 'P.N. Tortuguero', 'Limón · Canales del Caribe'],
    [8, 'Rincón de la Vieja', 'Guanacaste · Pailas volcánicas'],
    [9, 'Jardín Lankester', 'Cartago · Orquídeas y flora'],
    [10, 'Primer destino', 'Registrar tu primera visita'],
  ]),

  // Lámina 11: Territorio nacional, actividad, gastronomía y tiempo
  ...buildEntries('territorio-viaje', 'Territorio nacional', 'territorio', [
    [1, '7 Provincias', 'Visitar las 7 provincias'],
    [2, 'Sendero y bosque', '2 parques o reservas'],
    [3, 'Ruta accesible', 'Accesibilidad Ley 7600'],
    [4, 'Memoria viva', '2 museos o sitios históricos'],
    [5, 'Comida típica', '1 soda, café o restaurante'],
    [6, 'Sabor de cantón', '3 sodas, cafés o restaurantes'],
    [7, '3 días de viaje', 'Sumar 3 días en Mis viajes'],
    [8, '7 días Pura Vida', 'Sumar 7 días en Mis viajes'],
    [9, 'Voz viajera', 'Compartir tu experiencia'],
  ]),

  // Lámina 1: Selección variada (Formas filatélicas)
  ...buildEntries('filatelicos', 'Selección variada', 'lugar', [
    [1, 'Día de exploración', '5 lugares en un día'],
    [2, 'Sin miedo a las cuestas', 'Ruta con desnivel'],
    [3, 'Aventurero aéreo', 'Viajar en avión'],
    [4, 'Turismo consciente', 'Turismo sostenible'],
    [5, 'Historia viva', 'Visitar 3 museos'],
    [6, 'Caminante de montaña', 'Ruta de montaña'],
    [7, 'Viaje sobre rieles', 'Viajar en tren'],
    [8, 'Embajador de Costa Rica', '7 provincias y 10 parques'],
    [9, 'Nuevos horizontes', '5 cantones diferentes'],
    [10, 'Navegante', 'Viaje en barco'],
    [11, 'Apoyo local', '5 comercios locales'],
  ]),

  // Lámina 2: Exploración, movimiento y fauna
  ...buildEntries('exploracion-fauna', 'Exploración, movimiento y fauna', 'actividad', [
    [1, 'Explorador imparable', '10 lugares en un día'],
    [2, 'Viajero provincial', 'Visitar 3 provincias'],
    [3, 'Costa Rica de punta a punta', 'Las 7 provincias'],
    [4, 'Sin repetir destino', '5 viajes nuevos'],
    [5, 'Último destino', 'Después de las 6 p. m.'],
    [6, 'Caminante experto', '20.000 pasos'],
    [7, 'Caminos infinitos', 'Acumular 100 km'],
    [8, 'Explorador de senderos', '10 senderos diferentes'],
    [9, 'Amigo de los animales', 'Refugio animal'],
    [10, 'Corazón rescatista', 'Voluntariado animal'],
    [11, 'Compañero peludo', '3 viajes con mascota'],
    [12, 'Embajador animal', '3 centros de conservación'],
  ]),

  // Lámina 3: Gastronomía, cultura, arte y música
  ...buildEntries('gastronomia-cultura', 'Gastronomía, cultura, arte y música', 'gastronomia', [
    [1, 'Catador de café', 'Cafetería local'],
    [2, 'Dulce aventura', 'Postre tradicional'],
    [3, 'Nuevo sabor', 'Platillo nuevo'],
    [4, 'Aventurero gastronómico', 'Comidas de 5 provincias'],
    [5, 'Amante del arte', 'Visitar una galería'],
    [6, 'Entre libros', 'Visitar una biblioteca'],
    [7, 'Noche de teatro', 'Asistir a una obra'],
    [8, 'Música en vivo', 'Asistir a un concierto'],
    [9, 'Festivalero', 'Asistir a un festival'],
    [10, 'Explorador arqueológico', 'Sitio arqueológico'],
    [11, 'Cultura de pueblo', 'Comunidad tradicional'],
    [12, 'Cine viajero', 'Cine en otra provincia'],
  ]),

  // Lámina 4: Compañía, retos especiales y sellos secretos
  ...buildEntries('retos-secretos', 'Compañía, retos y sellos secretos', 'comunidad', [
    [1, 'Primer viaje en grupo', 'Aventura compartida'],
    [2, 'Nuevas amistades', 'Conocer gente en ruta'],
    [3, 'Viaje sorpresa', 'Destino desconocido'],
    [4, 'Compañeros de ruta', '5 viajes juntos'],
    [5, '24 horas de aventura', 'Viaje de un día'],
    [6, 'Fin de semana viajero', 'Escapada de fin de semana'],
    [7, 'Una semana explorando', '7 días de aventura'],
    [8, 'Sin fronteras', 'Visitar 3 países'],
    [9, 'Casualidad viajera', 'Descubrir sin planear'],
    [10, 'Tesoro escondido', 'Recomendado por viajero'],
    [11, 'El mapa completo', 'Todos los cantones'],
    [12, 'La ruta imposible', 'Completar ruta difícil'],
  ]),

  // Lámina 5: Clima, transporte y sostenibilidad
  ...buildEntries('clima-transporte', 'Clima, transporte y sostenibilidad', 'viaje', [
    [1, 'Cantando bajo la lluvia', 'Visitar mientras llueve'],
    [2, 'Calor tropical', 'Día muy caluroso'],
    [3, 'Dos climas, una aventura', 'Dos climas en un viaje'],
    [4, 'Aventurero frecuente', '3 fines de semana'],
    [5, 'Pasajero frecuente', 'Bus a otra provincia'],
    [6, 'Cruzando fronteras', 'Visitar otro país'],
    [7, 'Ecoexplorador', 'Jornada de limpieza'],
    [8, 'Protector del agua', 'Conservación de ríos'],
    [9, 'Voluntario viajero', 'Actividad comunitaria'],
    [10, 'Guardián del sendero', 'Mantenimiento de ruta'],
    [11, 'Cultura viva', 'Artesanía local'],
    [12, 'El regreso', 'Volver a tu favorito'],
  ]),

  // Lámina 6: Exploración, horarios y ecosistemas
  ...buildEntries('exploracion-ecosistemas', 'Exploración, horarios y ecosistemas', 'actividad', [
    [1, 'Explorador curioso', '3 lugares en un día'],
    [2, 'Turista local', '5 lugares de tu cantón'],
    [3, 'Madrugador viajero', 'Antes de las 7 a. m.'],
    [4, 'Viajero nocturno', 'Conocer de noche'],
    [5, 'Explorador de cuevas', 'Visitar una caverna'],
    [6, 'Bajo las estrellas', 'Observación astronómica'],
    [7, 'Corazón del humedal', 'Visitar un humedal'],
    [8, 'Tierra seca', 'Bosque seco tropical'],
    [9, 'Mirador infinito', 'Visitar 3 miradores'],
    [10, 'El abrazo del bosque', '5 parques nacionales'],
    [11, 'Huellas naturales', '3 reservas naturales'],
    [12, 'Coleccionista de destinos', '20 lugares diferentes'],
  ]),

  // Lámina 7: Clima y movimiento
  ...buildEntries('clima-movimiento', 'Clima y movimiento', 'viaje', [
    [1, 'Día de tormenta', 'Durante una tormenta'],
    [2, 'Entre la neblina', 'Lugar con neblina'],
    [3, 'Frío de montaña', 'Menos de 15 °C'],
    [4, 'Bajo el sol', 'Más de 30 °C'],
    [5, 'Amanecer dorado', 'Registrar un amanecer'],
    [6, 'Atardecer mágico', 'Registrar un atardecer'],
    [7, 'Arcoíris viajero', 'Registrar un arcoíris'],
    [8, 'Viaje entre nubes', 'Alta montaña nublada'],
    [9, 'Caminante', '5.000 pasos'],
    [10, 'Explorador activo', '10.000 pasos'],
    [11, 'Maratón de aventuras', 'Acumular 42 km'],
  ]),

  // Lámina 8: Fauna, viajes compartidos y gastronomía
  ...buildEntries('fauna-gastronomia', 'Fauna, viajes y gastronomía', 'gastronomia', [
    [1, 'Explorador emplumado', '5 especies de aves'],
    [2, 'Entre mariposas', 'Visitar un mariposario'],
    [3, 'Mundo submarino', 'Snorkel y vida marina'],
    [4, 'Patitas viajeras', 'Viajar con tu mascota'],
    [5, 'Fotógrafo salvaje', 'Fotografiar 5 especies'],
    [6, 'Amigos de carretera', 'Viaje con amigos'],
    [7, 'Tres generaciones', 'Viajar en familia'],
    [8, 'Viaje en solitario', 'Primer viaje solo'],
    [9, 'Ruta del café', 'Finca cafetalera'],
    [10, 'Sabores del Caribe', 'Gastronomía caribeña'],
    [11, 'Sabores del Pacífico', 'Costa pacífica'],
    [12, 'De feria en feria', '3 ferias del agricultor'],
    [13, 'De feria en feria', '3 ferias del agricultor'],
  ]),

  // Lámina 9: Cultura, transporte, hitos y sostenibilidad (sin "Aprendiz de tradiciones")
  ...buildEntries('cultura-sostenibilidad', 'Cultura, hitos y sostenibilidad', 'actividad', [
    [1, 'Patrimonio nacional', 'Sitio patrimonial'],
    [2, 'Aventurero sobre ruedas', 'Viajar en bicicleta'],
    [3, 'Entre dos costas', 'Caribe y Pacífico'],
    [4, 'Mochilero', 'Equipaje ligero'],
    [5, 'Pasaporte lleno', '50 sellos obtenidos'],
    [6, 'Leyenda viajera', '100 sellos obtenidos'],
    [7, 'El lugar escondido', 'Destino poco conocido'],
    [8, 'Huella responsable', 'Sin dejar basura'],
    [9, 'Manos a la tierra', 'Siembra de árboles'],
    [10, 'Embajador responsable', '10 visitas sostenibles'],
    [11, 'Cultura y tradición', 'Legado artesanal'],
    [12, 'Primer campamento', 'Dormir en tienda'],
  ]),
]

const EXACT_STAMP_BY_ID = {
  // Destinos emblemáticos (Lámina 10)
  'emblematico-fortin-heredia': '/sellos/destinos-territorio/sello-01.png',
  'lugar-fortin-heredia': '/sellos/destinos-territorio/sello-01.png',
  'emblematico-manuel-antonio': '/sellos/destinos-territorio/sello-02.png',
  'lugar-manuel-antonio': '/sellos/destinos-territorio/sello-02.png',
  'emblematico-teatro-nacional-san-jose': '/sellos/destinos-territorio/sello-03.png',
  'lugar-teatro-nacional-san-jose': '/sellos/destinos-territorio/sello-03.png',
  'emblematico-volcan-poas-poas': '/sellos/destinos-territorio/sello-04.png',
  'lugar-volcan-poas-poas': '/sellos/destinos-territorio/sello-04.png',
  'sello-cinco-cantones': '/sellos/destinos-territorio/sello-05.png',
  'emblematico-monumento-guayabo': '/sellos/destinos-territorio/sello-06.png',
  'lugar-monumento-guayabo': '/sellos/destinos-territorio/sello-06.png',
  'emblematico-tortuguero': '/sellos/destinos-territorio/sello-07.png',
  'lugar-tortuguero': '/sellos/destinos-territorio/sello-07.png',
  'emblematico-rincon-de-la-vieja-sector-las-pailas': '/sellos/destinos-territorio/sello-08.png',
  'lugar-rincon-de-la-vieja-sector-las-pailas': '/sellos/destinos-territorio/sello-08.png',
  'emblematico-jardin-botanico-lankester': '/sellos/destinos-territorio/sello-09.png',
  'lugar-jardin-botanico-lankester': '/sellos/destinos-territorio/sello-09.png',
  'sello-primer-destino': '/sellos/destinos-territorio/sello-10.png',

  // Territorio nacional, actividad, gastronomía y tiempo (Lámina 11)
  'sello-siete-provincias': '/sellos/territorio-viaje/sello-01.png',
  'sello-sendero-vivo': '/sellos/territorio-viaje/sello-02.png',
  'sello-turismo-accesible': '/sellos/territorio-viaje/sello-03.png',
  'sello-memoria-cultural': '/sellos/territorio-viaje/sello-04.png',
  'sello-comida-tipica': '/sellos/territorio-viaje/sello-05.png',
  'sello-ruta-gastronomica': '/sellos/territorio-viaje/sello-06.png',
  'sello-tiempo-viaje-3d': '/sellos/territorio-viaje/sello-07.png',
  'sello-semana-pura-vida': '/sellos/territorio-viaje/sello-08.png',
  'sello-voz-viajera': '/sellos/territorio-viaje/sello-09.png',

  // Insignias (rutea.badges) convertidas a sellos
  'primer-sello': '/sellos/destinos-territorio/sello-10.png',
  'cinco-cantones': '/sellos/destinos-territorio/sello-05.png',
  'tres-provincias': '/sellos/exploracion-fauna/sello-02.png',
  'siete-provincias': '/sellos/territorio-viaje/sello-01.png',

  // Retos / Logros (rutea.passport_challenges) convertidos a sellos
  'coleccion-naturaleza-2': '/sellos/territorio-viaje/sello-02.png',
  'coleccion-naturaleza-5': '/sellos/exploracion-ecosistemas/sello-10.png',
  'coleccion-cultura-2': '/sellos/territorio-viaje/sello-04.png',
  'coleccion-gastronomia-2': '/sellos/territorio-viaje/sello-06.png',
  'coleccion-accesible-1': '/sellos/territorio-viaje/sello-03.png',
  'coleccion-comunidad-1': '/sellos/territorio-viaje/sello-09.png',
}

const KEYWORD_TO_STAMP = [
  [/poas/i, '/sellos/destinos-territorio/sello-04.png'],
  [/manuel antonio/i, '/sellos/destinos-territorio/sello-02.png'],
  [/teatro nacional/i, '/sellos/destinos-territorio/sello-03.png'],
  [/guayabo/i, '/sellos/destinos-territorio/sello-06.png'],
  [/tortuguero/i, '/sellos/destinos-territorio/sello-07.png'],
  [/rincon de la vieja/i, '/sellos/destinos-territorio/sello-08.png'],
  [/fortin/i, '/sellos/destinos-territorio/sello-01.png'],
  [/lankester/i, '/sellos/destinos-territorio/sello-09.png'],
  [/primer destino|primera visita/i, '/sellos/destinos-territorio/sello-10.png'],
  [/5 cantones/i, '/sellos/destinos-territorio/sello-05.png'],
  [/7 provincias|siete provincias/i, '/sellos/territorio-viaje/sello-01.png'],
  [/sendero y bosque|2 parques/i, '/sellos/territorio-viaje/sello-02.png'],
  [/accesible|ley 7600/i, '/sellos/territorio-viaje/sello-03.png'],
  [/memoria viva|2 museos/i, '/sellos/territorio-viaje/sello-04.png'],
  [/comida tipica|1 soda/i, '/sellos/territorio-viaje/sello-05.png'],
  [/sabor de canton|3 sodas|3 sabores/i, '/sellos/territorio-viaje/sello-06.png'],
  [/3 dias/i, '/sellos/territorio-viaje/sello-07.png'],
  [/7 dias/i, '/sellos/territorio-viaje/sello-08.png'],
  [/voz viajera|resena/i, '/sellos/territorio-viaje/sello-09.png'],
  [/museo|historia/i, '/sellos/filatelicos/sello-05.png'],
  [/cafe|cafeteria/i, '/sellos/gastronomia-cultura/sello-01.png'],
  [/teatro/i, '/sellos/gastronomia-cultura/sello-07.png'],
  [/arqueolog|finca 6/i, '/sellos/gastronomia-cultura/sello-10.png'],
  [/parque nacional|bosque|monteverde/i, '/sellos/exploracion-ecosistemas/sello-10.png'],
  [/reserva|biodiversidad/i, '/sellos/exploracion-ecosistemas/sello-11.png'],
  [/humedal|cahuita|carara|manglar/i, '/sellos/exploracion-ecosistemas/sello-07.png'],
  [/mirador|volcan|arenal|irazu|turrialba/i, '/sellos/exploracion-ecosistemas/sello-09.png'],
  [/catarata|rio celeste|fortuna|agua/i, '/sellos/clima-transporte/sello-08.png'],
  [/playa|isla|pacifico/i, '/sellos/fauna-gastronomia/sello-11.png'],
  [/caribe|limon/i, '/sellos/fauna-gastronomia/sello-10.png'],
  [/patrimonio|basilica|orosi/i, '/sellos/cultura-sostenibilidad/sello-01.png'],
  [/sostenib|eco/i, '/sellos/filatelicos/sello-04.png'],
]

function hashString(input = '') {
  let hash = 0
  const str = String(input)
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0
  }
  return hash
}

const CATEGORY_TO_COLLECTIONS = {
  lugar: ['destinos-territorio', 'filatelicos'],
  gastronomia: ['gastronomia-cultura', 'fauna-gastronomia'],
  actividad: ['exploracion-fauna', 'exploracion-ecosistemas', 'cultura-sostenibilidad'],
  viaje: ['clima-movimiento', 'clima-transporte'],
  territorio: ['territorio-viaje', 'destinos-territorio'],
  comunidad: ['retos-secretos', 'fauna-gastronomia'],
}

export function resolveStampImage({ imageSrc, stampId = '', category = '', title = '', actionText = '' } = {}) {
  if (imageSrc) return imageSrc
  if (stampId && EXACT_STAMP_BY_ID[stampId]) {
    return EXACT_STAMP_BY_ID[stampId]
  }

  const normalized = `${stampId} ${title} ${actionText}`
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
  for (const [pattern, src] of KEYWORD_TO_STAMP) {
    if (pattern.test(normalized)) return src
  }

  const preferredCollections = CATEGORY_TO_COLLECTIONS[category]
  const pool = preferredCollections
    ? CUSTOM_STAMPS.filter((item) => preferredCollections.includes(item.collection))
    : CUSTOM_STAMPS
  const list = pool.length > 0 ? pool : CUSTOM_STAMPS
  const seed = `${stampId}|${title}|${actionText}|${category}`
  return list[hashString(seed) % list.length]?.src ?? '/sellos/destinos-territorio/sello-01.png'
}
