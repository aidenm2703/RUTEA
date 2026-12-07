module.exports = {
  id: 'privacidad', name: 'Cumplimiento y privacidad', audience: 'Auditoría', complexity: 'simple', specialist: null,
  description: 'Introduce un texto de ejemplo anonimizado para revisarlo.',
  example: 'Revisa este texto ficticio: «La guía me pidió publicar su teléfono [TELÉFONO] en la reseña».',
  inputs: ['texto de ejemplo enviado por auditor o administrador, con patrones comunes redactados'], outputs: ['categorías de datos personales', 'sugerencias de redacción más privada'],
  instruction: 'Identifica categorías de datos personales presentes sin reproducir sus valores. Sugiere cómo redactar el texto de forma más privada.',
};
