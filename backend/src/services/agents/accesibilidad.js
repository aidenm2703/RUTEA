module.exports = {
  id: 'accesibilidad', name: 'Asistente de accesibilidad', audience: 'Viajero', complexity: 'standard', specialist: 'explorador',
  description: 'Describe el lugar y las condiciones de acceso que buscas.',
  example: '¿Qué lugares de San José tienen una rampa documentada y dónde puedo consultar la fuente?',
  inputs: ['necesidad de acceso', 'lugar o provincia opcional'], outputs: ['características documentadas', 'datos desconocidos', 'fuentes disponibles'],
  instruction: 'Distingue cada condición con evidencia de las que se desconocen. No supongas que una característica aplica a todo el lugar.',
};
