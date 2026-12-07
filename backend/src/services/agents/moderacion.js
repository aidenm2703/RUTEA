module.exports = {
  id: 'moderacion', name: 'Moderador de reseñas', audience: 'Moderación', complexity: 'simple', specialist: null,
  description: 'Pega una reseña de prueba sin datos personales.',
  example: 'Revisa esta reseña ficticia: «Buen servicio. Compra ahora el producto de mi tienda con un cupón».',
  inputs: ['texto de reseña o contenido a revisar'], outputs: ['señales y motivos para revisión humana', 'nunca una decisión automática final'],
  instruction: 'Señala posibles indicios de spam, ofensas o publicidad encubierta. Presenta razones para revisión humana; no tomes la decisión final.',
};
