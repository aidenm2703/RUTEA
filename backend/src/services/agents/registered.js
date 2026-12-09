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
  // The eight registered agents share four Gemini credentials, two agents per key.
  credentialSlot: ({
    preguntale: 'pair1',
    accesibilidad: 'pair1',
    itinerario: 'pair2',
    maleta: 'pair2',
    presupuesto: 'pair3',
    recuerdos: 'pair3',
    moderacion: 'pair4',
    privacidad: 'pair4',
  })[agent.id],
}));
