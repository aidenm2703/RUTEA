// Perfil de cada agente: nombre según lo que hace, dónde vive en la app y cómo saluda.
// Es la única fuente de nombres: el catálogo de agentes, el panel de estado y los saludos la usan.
// chat: true significa que la persona puede conversar con el agente (pasa por el modelo).
// chat: false significa que el agente solo observa y propone (tarjetas y saludos, sin modelo).

const PROFILES = {
  explorador: {
    nombre: 'Rumbo',
    funcion: 'Explorador de destinos',
    secciones: ['explorar', 'mapa', 'lugar'],
    chat: true,
    tagline: 'Contame qué paisaje te llama y busco algo que no esté en todas las guías.',
  },
  eventos: {
    nombre: 'Agenda',
    funcion: 'Eventos y experiencias gratis',
    secciones: ['comunidad', 'notificaciones'],
    chat: true,
    tagline: 'Te aviso de lo gratis y lo bonito que pasa cerca, sin que tengas que buscarlo.',
  },
  planificador: {
    nombre: 'Ruta',
    funcion: 'Rutas, gasolina y clima',
    secciones: ['viaje'],
    chat: true,
    tagline: 'Calculo la gasolina y el clima de tus paradas para que el día te rinda.',
  },
  itinerario: {
    nombre: 'Hoja de ruta',
    funcion: 'Días y paradas',
    secciones: ['viaje'],
    chat: true,
    tagline: 'Ordenamos las paradas por día para no correr de un lado a otro.',
  },
  presupuesto: {
    nombre: 'Cuentas',
    funcion: 'Gastos y presupuesto',
    secciones: ['viaje'],
    chat: true,
    tagline: 'Llevo las cuentas del viaje para que el total no te sorprenda.',
  },
  maleta: {
    nombre: 'Maleta',
    funcion: 'Qué llevar según el clima',
    secciones: ['viaje', 'mapa'],
    chat: true,
    tagline: 'Te digo qué llevar según el clima que viene.',
  },
  accesibilidad: {
    nombre: 'Senda',
    funcion: 'Accesibilidad: rampas, baños y senderos',
    secciones: ['lugar', 'mapa'],
    chat: true,
    tagline: 'Te digo qué está documentado sobre accesos, sin inventar.',
  },
  preguntale: {
    nombre: 'Pregúntale',
    funcion: 'Lo que hay que saber de un lugar',
    secciones: ['lugar'],
    chat: true,
    tagline: 'Preguntame lo que quieras de un lugar y te respondo con lo verificado.',
  },
  biodiversidad: {
    nombre: 'Guía de campo',
    funcion: 'Especies de tu zona',
    secciones: ['biodiversidad'],
    chat: false,
    tagline: 'Te cuento qué se ha registrado por tu zona, según fuentes reales.',
  },
  sellos: {
    nombre: 'Estampa',
    funcion: 'Tu colección de sellos',
    secciones: ['sellos'],
    chat: false,
    tagline: 'Llevo la cuenta de tu colección para que no te quede ninguno a medias.',
  },
  recuerdos: {
    nombre: 'Diario',
    funcion: 'Recuerdos y resumen anual',
    secciones: ['resumen', 'pasaporte'],
    chat: true,
    tagline: 'Guardo el hilo de tus viajes para que tu año se cuente solo.',
  },
  cultura: {
    nombre: 'Charla',
    funcion: 'Expresiones y costumbres',
    secciones: ['glosario', 'comunidad'],
    chat: false,
    tagline: 'Te explico cómo se habla en cada provincia para que no te pierdas en la conversación.',
  },
  moderacion: {
    nombre: 'Vigía',
    funcion: 'Revisión de reseñas',
    secciones: ['moderacion'],
    chat: true,
    tagline: 'Reviso que las reseñas sean útiles y respetuosas.',
  },
  privacidad: {
    nombre: 'Guardián',
    funcion: 'Datos y privacidad',
    secciones: ['ajustes'],
    chat: true,
    tagline: 'Cuido tus datos y te muestro qué se guarda y por qué.',
  },
  orquestador: {
    nombre: 'Coordinador',
    funcion: 'Reparte el trabajo entre agentes',
    secciones: [],
    chat: false,
    tagline: 'Decido qué agente debe hablar y evito repetirte lo mismo.',
  },
};

function timeGreeting(hour) {
  if (hour < 12) return '¡Buenos días';
  if (hour < 18) return '¡Buenas tardes';
  return '¡Buenas noches';
}

/**
 * Saludo cálido y breve. Usa el nombre de pila solo si la persona lo tiene guardado.
 * Los recuerdos se añaden aparte, y solo si la memoria está activa.
 */
function greetingFor(agentId, { firstName = null, hour = 12 } = {}) {
  const profile = PROFILES[agentId];
  if (!profile) return null;
  const who = firstName ? `, ${firstName}` : '';
  return `${timeGreeting(hour)}${who}! Soy ${profile.nombre}. ${profile.tagline}`;
}

module.exports = { PROFILES, greetingFor, timeGreeting };
