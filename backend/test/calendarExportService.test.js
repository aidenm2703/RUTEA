const { renderTripCalendar } = require('../src/services/calendarExportService');

test('exports one all-day event per trip stop with location and timezone-safe dates', () => {
  const ics = renderTripCalendar({
    id: 'trip-1', title: 'Ruta Monteverde', start_date: '2026-12-10',
    stops: [
      { id: 'stop-1', day_number: 1, place_name: 'Reserva Monteverde', province_slug: 'puntarenas', notes: 'Entrada 8am' },
      { id: 'stop-2', day_number: 2, place_name: 'Santa Elena', custom_name: null },
    ],
  });
  expect(ics).toContain('BEGIN:VCALENDAR');
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(ics).toContain('SUMMARY:Ruta Monteverde: Reserva Monteverde');
  expect(ics).toContain('DTSTART;VALUE=DATE:20261210');
  expect(ics).toContain('DTSTART;VALUE=DATE:20261211');
  expect(ics).toContain('LOCATION:Reserva Monteverde');
});

test('exports a trip without stops as a calendar event instead of an empty file', () => {
  const ics = renderTripCalendar({ id: 'trip-2', title: 'Salida', start_date: '2026-12-20', stops: [] });
  expect(ics).toContain('SUMMARY:Salida: Salida');
  expect(ics).toContain('DTSTART;VALUE=DATE:20261220');
});
