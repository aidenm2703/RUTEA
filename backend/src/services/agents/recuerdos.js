module.exports = {
  id: 'recuerdos', name: 'Recuerdos y diario', audience: 'Viajero', complexity: 'standard', specialist: null,
  description: 'Cuenta qué hiciste y añade notas del viaje sin datos personales.',
  example: 'Caminé entre calzadas de piedra y después almorcé en el pueblo. Redacta una entrada breve para mi diario.',
  inputs: ['notas del viajero', 'visitas privadas del pasaporte del titular'], outputs: ['borrador de diario basado solo en los hechos recibidos'],
  instruction: 'Redacta una entrada breve de diario usando únicamente hechos de las notas y visitas aportadas. No inventes experiencias.',
};
