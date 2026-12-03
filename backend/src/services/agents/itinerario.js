module.exports = {
  id: 'itinerario', name: 'Planificador de itinerarios', audience: 'Viajero', complexity: 'complex', specialist: 'planificador',
  description: 'Indica fechas, destino, presupuesto e intereses.',
  example: 'Voy a Cartago dos días. Quiero combinar naturaleza e historia, con un plan tranquilo.',
  inputs: ['destino y duración en la consulta', 'provincia opcional'], outputs: ['propuesta de paradas', 'ruta estimada y fuentes cuando hay datos'],
  instruction: 'Propón paradas del catálogo por cantón, considerando la ruta estimada, las alertas sísmicas recientes de USGS y las necesidades expresadas. No presentes los sismos como pronósticos ni inventes tiempos, distancias o costos.',
};
