const detectors = [
  ['correo', /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i],
  ['cédula', /\b\d-\d{4}-\d{4}\b/],
  ['teléfono', /(?:\+506[\s-]?)?(?:[2-8]\d{3})[\s-]?\d{4}\b/],
];

function findPersonalData(value, categories = new Set()) {
  if (typeof value === 'string') {
    if (/^data:image\/(?:jpeg|png|webp);base64,/i.test(value)) return [...categories];
    for (const [category, pattern] of detectors) if (pattern.test(value)) categories.add(category);
  } else if (Array.isArray(value)) {
    value.forEach((item) => findPersonalData(item, categories));
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (/^(businessLegalId|imageUrl|avatarUrl|bannerUrl)$/i.test(key)) continue;
      findPersonalData(item, categories);
    }
  }
  return [...categories];
}

function privacyScanner(request, response, next) {
  const categories = findPersonalData(request.body);
  if (categories.length) {
    return response.status(400).json({
      error: 'El contenido parece incluir datos personales. Elimínalos o reemplázalos antes de publicar.',
      personalDataDetected: categories,
    });
  }
  return next();
}

module.exports = { privacyScanner, findPersonalData };
