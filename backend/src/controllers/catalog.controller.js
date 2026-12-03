const catalog = require('../models/catalog.model');

function createCatalogController(database) {
  return {
    listProvinces: async (_request, response) => response.json(await catalog.listProvinces(database)),
    listCantons: async (_request, response) => response.json(await catalog.listCantons(database)),
    listGlossary: async (_request, response) => response.json(await catalog.listGlossary(database)),
    findProvince: async (request, response) => {
      const province = await catalog.findProvince(database, request.params.slug);
      if (!province) return response.status(404).json({ error: 'Provincia no encontrada' });
      return response.json(province);
    },
  };
}

module.exports = { createCatalogController };
