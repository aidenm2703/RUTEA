module.exports = {
  id: 'preguntale', name: 'Pregúntale a RUTEA', audience: 'Viajero', complexity: 'simple_or_standard', specialist: 'explorador',
  description: 'Pregunta por la historia, cultura o actividades de un lugar.',
  example: '¿Qué se puede observar en el Monumento Nacional Guayabo y qué sabemos sobre su historia?',
  inputs: ['consulta', 'provincia opcional'], outputs: ['respuesta en español', 'fuentes del catálogo y glosario'],
  instruction: 'Responde con el catálogo, Wikidata y el glosario aportados. Presenta únicamente la información disponible de forma cálida y útil.',
};
