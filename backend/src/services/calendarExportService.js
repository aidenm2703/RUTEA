const { createEvents } = require('ics');

function addDays(isoDate, amount) {
  const date = new Date(`${String(isoDate).slice(0, 10)}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
}

function escapeText(value) { return String(value || '').replace(/[\r\n]/g, ' ').slice(0, 500); }

function renderTripCalendar(trip) {
  const stops = trip.stops.length ? trip.stops : [{ id: `trip-${trip.id}`, day_number: 1, place_name: trip.title, notes: 'Viaje RUTEA' }];
  const events = stops.map((stop) => {
    const start = addDays(trip.start_date, Math.max(0, Number(stop.day_number || 1) - 1));
    const place = stop.place_name || stop.custom_name || trip.title;
    const location = [place, stop.address, stop.province_slug, 'Costa Rica'].filter(Boolean).join(', ');
    return {
      uid: `rutea-${trip.id}-${stop.id}@rutea`,
      title: escapeText(`${trip.title}: ${place}`),
      description: escapeText([stop.notes, 'Planificado con RUTEA'].filter(Boolean).join('\n')),
      location: escapeText(location),
      start,
      end: addDays(trip.start_date, Math.max(0, Number(stop.day_number || 1))),
      productId: 'RUTEA/Trip Calendar',
      calName: 'RUTEA',
      status: 'CONFIRMED',
    };
  });
  const result = createEvents(events, { calName: 'RUTEA' });
  if (result.error) throw result.error;
  return result.value;
}

module.exports = { renderTripCalendar };
