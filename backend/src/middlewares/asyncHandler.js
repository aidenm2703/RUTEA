function asyncHandler(handler) {
  return function handleAsync(request, response, next) {
    return Promise.resolve(handler(request, response, next)).catch(next);
  };
}

module.exports = { asyncHandler };
