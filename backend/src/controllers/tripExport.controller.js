const model = require('../models/tripExport.model');
const { renderTripCalendar } = require('../services/calendarExportService');

function createTripExportController(database) {
  return {
    exportIcs: async (request, response) => {
      const trip = await model.findOwnedTripForExport(database, request.params.id, request.user.id);
      if (!trip) return response.status(404).json({ error: 'Viaje no encontrado.' });
      const calendar = renderTripCalendar(trip);
      const safeName = String(trip.title).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 60) || 'viaje-rutea';
      response.set('Content-Type', 'text/calendar; charset=utf-8');
      response.set('Content-Disposition', `attachment; filename="${safeName}.ics"`);
      return response.send(calendar);
    },
  };
}

module.exports = { createTripExportController };
