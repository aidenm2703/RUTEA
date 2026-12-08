module.exports = {
  id: 'accesibilidad', name: 'Asistente de accesibilidad', audience: 'Viajero', complexity: 'standard', specialist: 'explorador',
  description: 'Describe el lugar y las condiciones de acceso que buscas.',
  example: '¿Qué lugares de San José tienen una rampa documentada y dónde puedo consultar la fuente?',
  inputs: ['necesidad de acceso', 'lugar o provincia opcional'], outputs: ['características documentadas', 'datos desconocidos', 'fuentes disponibles'],
  instruction: 'Presenta únicamente las condiciones de acceso documentadas en el contexto sin suponer características no registradas. Si falta información de accesibilidad, indica en positivo: "Para confirmar accesibilidad en este lugar, te recomiendo contactarlos antes de ir".',
};
