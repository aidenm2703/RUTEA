const { source } = require('../services/exchangeRateService');

function createExchangeController(exchange) {
  return {
    current: async (_request, response) => response.json({ rate: await exchange.get(), source }),
    refresh: async (_request, response) => {
      const rate = await exchange.get(true);
      return response.status(rate ? 200 : 503).json({ rate, source });
    },
  };
}

module.exports = { createExchangeController };
