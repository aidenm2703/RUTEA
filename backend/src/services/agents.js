const { tracked } = require('./integrationLogs');
const { generateWithTiering, loadGeminiCredentials } = require('./geminiService');

const legacyAgents = [
  ['preguntale', 'Pregúntale a RUTEA', 'Viajero', 'simple_or_standard', 'explorador',
    'Pregunta por la historia, cultura o actividades de un lugar.',
    'Responde con el catálogo, Wikidata y el glosario aportados. Señala los datos que falten.'],
  ['itinerario', 'Planificador de itinerarios', 'Viajero', 'complex', 'planificador',
    'Indica fechas, destino, presupuesto e intereses.',
    'Propón paradas del catálogo agrupadas por cantón usando distancias y tiempos reales del contexto cuando existan. No inventes tiempos, distancias ni costos.'],
  ['accesibilidad', 'Asistente de accesibilidad', 'Viajero', 'standard', 'explorador',
    'Describe el lugar y las condiciones de acceso que buscas.',
    'Distingue cada condición con evidencia de las que se desconocen. No supongas que una característica aplica a todo el lugar.'],
  ['maleta', 'Maleta y clima', 'Viajero', 'simple', 'planificador',
    'Indica la localidad, las fechas y las actividades para preparar tu equipaje.',
    'Prepara una lista de equipaje usando el pronóstico y calidad del aire solo para la localidad y fechas cubiertas. Conserva las reglas de equipaje del backend. Si el pronóstico dice Desconocido, indícalo.'],
  ['presupuesto', 'Presupuesto y gastos', 'Viajero', 'standard', 'planificador',
    'Introduce presupuesto, gastos y moneda.',
    'Clasifica los gastos y presenta montos por moneda. Usa el tipo de cambio de Hacienda y precios de combustible RECOPE del contexto indicando fecha y fuente. Diferencia estimaciones de precios reales.'],
  ['moderacion', 'Moderador de reseñas', 'Moderación', 'simple', null,
    'Pega una reseña de prueba sin datos personales.',
    'Señala posibles indicios de spam, ofensas o publicidad encubierta. Presenta razones para revisión humana.'],
  ['recuerdos', 'Recuerdos y diario', 'Viajero', 'standard', null,
    'Cuenta qué hiciste y añade notas del viaje sin datos personales.',
    'Redacta una entrada breve de diario usando únicamente hechos de las notas y visitas aportadas.'],
  ['privacidad', 'Cumplimiento y privacidad', 'Auditoría', 'simple', null,
    'Introduce un texto de ejemplo anonimizado para revisarlo.',
    'Identifica categorías de datos personales presentes sin reproducir los valores. Sugiere cómo redactar el texto de forma más privada.'],
].map(([id, name, audience, complexity, specialist, description, instruction]) => ({
  id, name, audience, complexity, specialist, kind: 'registered', description, instruction,
}));

const specialistAgents = [
  ['explorador', 'Agente Explorador', 'Especialista', 'standard', 'explorador',
    'Descubre destinos, museos, parques, lugares poco conocidos, naturaleza, biodiversidad y cultura.',
    'Actúa como especialista Explorador de Costa Rica. Combina fichas del catálogo RUTEA con atractivos de OpenTripMap, contexto cultural de Wikidata, accesibilidad de Overpass y biodiversidad de iNaturalist, GBIF y eBird presentes en el contexto. Cita fuentes reales y marca lo no documentado como Desconocido.'],
  ['eventos', 'Agente Eventos y Experiencias', 'Especialista', 'standard', 'eventos',
    'Consulta conciertos, festivales, ferias, exposiciones, actividades gratuitas y agenda familiar.',
    'Actúa como especialista de Eventos y Experiencias en Costa Rica. Usa la agenda verificada (MCJ, Ticketmaster si está disponible y agenda RUTEA) filtrada por provincia, categoría y fechas. No inventes fechas ni entradas gratuitas sin evidencia.'],
  ['planificador', 'Agente Planificador', 'Especialista', 'complex', 'planificador',
    'Diseña itinerarios por días, optimiza rutas, estima combustible RECOPE, tipo de cambio, clima y accesibilidad.',
    'Actúa como especialista Planificador de rutas en Costa Rica. Organiza el viaje día por día integrando distancias y tiempos de ruta (OpenRouteService/Google Routes), pronóstico y calidad del aire (Open-Meteo), tipo de cambio (Hacienda), combustible (RECOPE) y avisos de seguridad (Bomberos). Diferencia siempre precios verificados de estimaciones.'],
  ['orquestador', 'Orquestador RUTEA', 'Orquestador', 'complex', 'orquestador',
    'Analiza tu solicitud completa y coordina únicamente los especialistas y agentes necesarios.',
    'Sintetiza de forma clara y accionable las respuestas de los especialistas activados para la consulta, citando cada fuente y evitando redundancias.'],
].map(([id, name, audience, complexity, specialist, description, instruction]) => ({
  id, name, audience, complexity, specialist, kind: 'specialist', description, instruction,
}));

const agents = [...legacyAgents, ...specialistAgents];

const examples = {
  preguntale: '¿Qué se puede observar en el Monumento Nacional Guayabo y qué sabemos sobre su historia?',
  itinerario: 'Voy a Cartago dos días. Quiero combinar naturaleza e historia, con un plan tranquilo.',
  accesibilidad: '¿Qué lugares de San José tienen una rampa documentada y dónde puedo consultar la fuente?',
  maleta: 'Haré caminatas por la mañana durante dos días. ¿Qué debería llevar para el clima?',
  presupuesto: 'Presupuesté ₡40.000. Gasté ₡15.000 en transporte, ₡9.500 en comida y ₡6.500 en entradas.',
  moderacion: 'Revisa esta reseña ficticia: «Buen servicio. Compra ahora el producto de mi tienda con un cupón».',
  recuerdos: 'Caminé entre calzadas de piedra y después almorcé en el pueblo. Redacta una entrada breve para mi diario.',
  privacidad: 'Revisa este texto ficticio: «La guía me pidió publicar su teléfono [TELÉFONO] en la reseña».',
  explorador: 'Recomiéndame naturaleza, aves y patrimonio cultural poco conocido cerca de Cartago o Turrialba.',
  eventos: '¿Qué ferias, conciertos o actividades culturales gratuitas hay próximamente en San José o Limón?',
  planificador: 'Planifica una ruta de 2 días por Cartago saliendo desde San José con clima, distancia y presupuesto de gasolina.',
  orquestador: 'Quiero ir este fin de semana a San José y Cartago: dime qué museos o parques ver, si hay eventos gratuitos y cuánto gastaría en gasolina.',
};

const staff = { moderacion: ['admin', 'moderator'], privacidad: ['admin', 'auditor'] };

function canRun(agent, role) {
  return staff[agent.id]?.includes(role) ?? Boolean(role);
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

  // If no multi-tier env or explicit mock in unit tests that intercepts global.fetch, generateWithTiering works seamlessly.
  const credentials = loadGeminiCredentials(gemini);
  if (!credentials.length && gemini?.key && gemini?.model) {
    // Fallback for plain mock object in tests
    return tracked(database, 'Gemini', '/models/:model:generateContent', async () => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(gemini.model)}:generateContent`;
      const response = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gemini.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: `Responde en español. ${agent.instruction}` }] },
          contents: [{ role: 'user', parts: [{ text: JSON.stringify({ consulta: prompt, contexto: context }) }] }],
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
    context,
    complexity,
    specialistSlug: options.specialistSlug ?? agent.specialist ?? null,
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
