module.exports = [
  require('./preguntale'),
  require('./itinerario'),
  require('./accesibilidad'),
  require('./maleta'),
  require('./presupuesto'),
  require('./moderacion'),
  require('./recuerdos'),
  require('./privacidad'),
].map((agent) => ({
  ...agent,
  kind: 'registered',
  // Keep the eight public agents evenly assigned across the three Gemini keys.
  credentialSlot: ({
    preguntale: 'explorador',
    accesibilidad: 'explorador',
    recuerdos: 'explorador',
    moderacion: 'eventos',
    privacidad: 'eventos',
    itinerario: 'planificador',
    maleta: 'planificador',
    presupuesto: 'planificador',
  })[agent.id],
}));
