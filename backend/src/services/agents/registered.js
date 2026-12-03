module.exports = [
  require('./preguntale'),
  require('./itinerario'),
  require('./accesibilidad'),
  require('./maleta'),
  require('./presupuesto'),
  require('./moderacion'),
  require('./recuerdos'),
  require('./privacidad'),
].map((agent) => ({ ...agent, kind: 'registered' }));
