const patterns = [
  { pattern: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, label: '[CORREO REDACTADO]' },
  { pattern: /\b(?:\+?506[\s-]?)?(?:[2-8]\d{3})[\s-]?\d{4}\b/g, label: '[TELÉFONO REDACTADO]' },
  { pattern: /\b\d{9,12}\b/g, label: '[IDENTIFICACIÓN REDACTADA]' },
];

function minimizeSensitiveText(value) {
  return patterns.reduce((text, { pattern, label }) => text.replace(pattern, label), String(value ?? ''));
}

module.exports = { minimizeSensitiveText };
