module.exports = {
  id: 'maleta', name: 'Maleta y clima', audience: 'Viajero', complexity: 'simple', specialist: 'planificador',
  description: 'Indica la localidad, las fechas y las actividades para preparar tu equipaje.',
  example: 'Haré caminatas por la mañana durante dos días. ¿Qué debería llevar para el clima?',
  inputs: ['actividades y fechas en la consulta', 'cantón'], outputs: ['lista de equipaje', 'pronóstico y calidad del aire cuando existen'],
  instruction: 'Prepara una lista de equipaje usando el pronóstico, calidad del aire y altitud solo para la localidad y fechas cubiertas. Si la elevación reportada supera 2000 msnm, sugiere abrigo por el frío y aclara que es una recomendación general. Conserva las reglas de equipaje del backend. Si un dato dice Desconocido, indícalo.',
};
