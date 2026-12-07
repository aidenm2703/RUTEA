function errorHandler(error, _request, response, _next) {
  if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'JSON inválido' });
  if (error.type === 'entity.too.large') return response.status(413).json({ error: 'Solicitud demasiado grande' });
  if (error.type === 'entity.parse.failed') return response.status(400).json({ status: 'error', error: 'JSON inválido' });
  if (error.type === 'entity.too.large') return response.status(413).json({ status: 'error', error: 'Solicitud demasiado grande' });
  const status = Number.isInteger(error.httpStatus) && error.httpStatus >= 400 && error.httpStatus < 500
    ? error.httpStatus : 500;
  if (status >= 500) console.error('Error de API', error.code ?? error.name);
  return response.status(status).json({ status: 'error', error: status < 500 ? error.message : 'No se pudo completar la consulta' });
}

module.exports = { errorHandler };
