const { tracked } = require('./integrationLogs');
const { generateWithTiering, loadGeminiCredentials } = require('./geminiService');
const { buildSystemInstruction, sanitizeContext } = require('./agents/responseGuard');

const legacyAgents = require('./agents/registered');

const PRIMARY_APIS = {
  explorador: ['OpenTripMap', 'iNaturalist'],
  eventos: ['Agenda Cultural MCJ', 'Ticketmaster'],
  planificador: ['Google Routes', 'Open-Meteo'],
  orquestador: ['Gemini API', 'APIs de hasta dos especialistas activados'],
};

const specialistAgents = [
  ['explorador', 'Agente Explorador', 'Especialista', 'standard', 'explorador',
    'Descubre destinos, museos, parques, lugares poco conocidos, naturaleza, biodiversidad y cultura.',
    'Actúa como especialista Explorador de Costa Rica. Combina fichas del catálogo RUTEA con atractivos de OpenTripMap, contexto cultural de Wikidata, accesibilidad de Overpass y biodiversidad de iNaturalist, GBIF y eBird presentes en el contexto. Cita fuentes reales y marca lo no documentado como Desconocido.'],
  ['eventos', 'Agente Eventos y Experiencias', 'Especialista', 'standard', 'eventos',
    'Consulta conciertos, festivales, ferias, exposiciones, actividades gratuitas y agenda familiar.',
    'Actúa como especialista de Eventos y Experiencias en Costa Rica. Usa la agenda verificada (MCJ, Ticketmaster si está disponible y agenda RUTEA) filtrada por provincia, categoría y fechas. No inventes fechas ni entradas gratuitas sin evidencia.'],
  ['planificador', 'Agente Planificador', 'Especialista', 'complex', 'planificador',
    'Diseña itinerarios por días, optimiza rutas, estima combustible RECOPE, tipo de cambio, clima y accesibilidad.',
    'Actúa como especialista Planificador de rutas en Costa Rica. Organiza el viaje día por día integrando distancias y tiempos de ruta (Google Routes/OpenRouteService/OSRM), pronóstico y calidad del aire (Open-Meteo), tipo de cambio (Hacienda), combustible (RECOPE), avisos de seguridad (Bomberos) y sismos recientes de USGS. Los sismos no son pronósticos. Diferencia siempre precios verificados de estimaciones.'],
  ['orquestador', 'Orquestador RUTEA', 'Orquestador', 'complex', 'orquestador',
    'Analiza tu solicitud completa y coordina únicamente los especialistas y agentes necesarios.',
    'Sintetiza de forma clara y accionable las respuestas de los especialistas activados para la consulta, citando cada fuente y evitando redundancias.'],
].map(([id, name, audience, complexity, specialist, description, instruction]) => ({
  id, name, audience, complexity, specialist, kind: 'specialist', description,
  instruction: `${instruction} Fuentes principales asignadas: ${PRIMARY_APIS[id].join(' y ')}. Úsalas solo cuando sus resultados estén presentes en el contexto y cita las fuentes verificables.`,
  primaryApis: PRIMARY_APIS[id],
  credentialSlot: specialist === 'orquestador' ? 'planificador' : specialist,
}));

const agents = [...legacyAgents, ...specialistAgents];

const examples = {
  ...Object.fromEntries(legacyAgents.map(({ id, example }) => [id, example])),
  explorador: 'Recomiéndame naturaleza, aves y patrimonio cultural poco conocido cerca de Cartago o Turrialba.',
  eventos: '¿Qué ferias, conciertos o actividades culturales gratuitas hay próximamente en San José o Limón?',
  planificador: 'Planifica una ruta de 2 días por Cartago saliendo desde San José con clima, distancia y presupuesto de gasolina.',
  orquestador: 'Quiero ir este fin de semana a San José y Cartago: dime qué museos o parques ver, si hay eventos gratuitos y cuánto gastaría en gasolina.',
};
const roleAccess = {
  preguntale: ['traveler', 'admin'],
  itinerario: ['traveler', 'admin'],
  accesibilidad: ['traveler', 'admin'],
  maleta: ['traveler', 'admin'],
  presupuesto: ['traveler', 'admin'],
  moderacion: ['admin', 'moderator'],
  recuerdos: ['traveler', 'admin'],
  privacidad: ['admin', 'auditor'],
  explorador: ['traveler', 'admin'],
  eventos: ['traveler', 'admin'],
  planificador: ['traveler', 'admin'],
  orquestador: ['traveler', 'admin'],
};

function canRun(agent, role) {
  return roleAccess[agent.id]?.includes(role) ?? false;
}

/**
 * Deterministic + lightweight intent classifier for the Orchestrator.
 * Selects ONLY the relevant specialist(s) (1 or 2 max) instead of running all 3 blindly.
 */
function routeIntent(prompt) {
  const norm = prompt.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const wantsExplorer = /\b(destinos?|lugares?|museos?|parques?|naturaleza|biodiversidad|aves?|pajaros?|flora|fauna|especies?|patrimonio|historia|cultura|poco conocidos?|escondidos?|accesib\w*|rampas?|senderos?|fotos?|fotografias?)\b/.test(norm);
  const wantsEvents = /\b(eventos?|conciertos?|festival(?:es)?|ferias?|exposicion(?:es)?|agenda|teatro|ballet|actividad(?:es)? gratuitas?|familiar(?:es)?|fin de semana|hoy|manana)\b/.test(norm);
  const wantsPlanner = /\b(itinerarios?|rutas?|distancias?|tiempos?|viajes?|dias?|presupuestos?|costos?|gastos?|gasolina|combustibles?|recope|clima|lluvias?|aire|maletas?|equipajes?|transportes?|planific\w*|plan)\b/.test(norm);

  const selected = [];
  if (wantsPlanner) selected.push('planificador');
  if (wantsEvents) selected.push('eventos');
  if (wantsExplorer) selected.push('explorador');

  if (!selected.length) selected.push('explorador');
  // Cap at 2 specialists per orchestrated turn unless explicit multi-domain ask
  return selected.slice(0, 2);
}

async function generateDetailed(gemini, agent, prompt, context, database, options = {}) {
  const complexity = options.complexity ?? (agent.complexity === 'simple_or_standard'
    ? (prompt.length > 220 ? 'standard' : 'simple')
    : agent.complexity ?? 'standard');
  const cleanContext = sanitizeContext(context);

  // If no multi-tier env or explicit mock in unit tests that intercepts global.fetch, generateWithTiering works seamlessly.
  const credentials = loadGeminiCredentials(gemini);
  if (!credentials.length && gemini?.key && gemini?.model) {
    // Fallback for plain mock object in tests
    const systemInstruction = buildSystemInstruction(agent, {
      reinforced: Boolean(options.reinforced),
      memoryBlock: options.memoryBlock || '',
      lang: options.lang || 'es',
    });
    return tracked(database, 'Gemini', '/models/:model:generateContent', async () => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(gemini.model)}:generateContent`;
      const response = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gemini.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: JSON.stringify({ consulta: prompt, contexto: cleanContext }) }] }],
          generationConfig: { maxOutputTokens: 1800 },
        }),
      });
      if (!response.ok) throw Object.assign(new Error('Gemini no pudo responder'), { status: response.status });
      const payload = await response.json();
      const answer = payload.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('').trim();
      if (!answer) throw new Error('Gemini no devolvió una respuesta');
      return { answer, model: gemini.model, usage: { promptTokens: null, outputTokens: null } };
    });
  }

  return generateWithTiering(gemini, {
    agent,
    prompt,
    context: cleanContext,
    complexity,
    specialistSlug: options.specialistSlug ?? agent.specialist ?? null,
    credentialSlot: options.credentialSlot ?? agent.credentialSlot ?? agent.specialist ?? null,
    reinforced: Boolean(options.reinforced),
    memoryBlock: options.memoryBlock || '',
    lang: options.lang || 'es',
  }, database);
}

async function generate(gemini, agent, prompt, context, database, options = {}) {
  const result = await generateDetailed(gemini, agent, prompt, context, database, options);
  return result.answer;
}

module.exports = {
  agents,
  legacyAgents,
  specialistAgents,
  examples,
  canRun,
  routeIntent,
  generate,
  generateDetailed,
};
