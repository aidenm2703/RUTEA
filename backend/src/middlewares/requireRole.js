function requireRole(...roles) {
  const allowed = new Set(roles.flat());
  return function authorizeRole(request, response, next) {
    if (!request.user) return response.status(401).json({ error: 'Se requiere una sesión válida.' });
    if (!allowed.has(request.user.role)) return response.status(403).json({ error: 'No tienes permiso para realizar esta acción.' });
    return next();
  };
}

module.exports = { requireRole };
