function validate(check) {
  return function validateRequest(request, response, next) {
    const result = check(request);
    if (result !== true) return response.status(400).json({ error: typeof result === 'string' ? result : 'Solicitud inválida' });
    return next();
  };
}

module.exports = { validate };
