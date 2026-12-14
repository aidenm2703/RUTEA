const { createTripReminderScheduler, REMINDER_HOURS } = require('../src/services/tripReminderScheduler');

test('sends each due stop reminder once for 24 hours and 2 hours before', async () => {
  const claims = new Set();
  const sent = [];
  const database = {
    async query(sql, params) {
      if (sql.includes('select s.id as stop_id')) {
        const hours = params[1];
        return { rows: [{ stop_id: 'stop-1', trip_id: 'trip-1', user_id: 'user-1', trip_title: 'Arenal', stop_name: 'La Fortuna' }] };
      }
      if (sql.includes('insert into rutea.trip_reminder_deliveries')) {
        const key = `${params[0]}:${params[1]}`;
        if (claims.has(key)) return { rows: [] };
        claims.add(key);
        return { rows: [{ stop_id: params[0] }] };
      }
      if (sql.includes('update rutea.trip_reminder_deliveries')) return { rows: [] };
      throw new Error('Unexpected query');
    },
  };
  const push = { async sendToUser(userId, payload) { sent.push({ userId, payload }); return { sent: 1 }; } };
  const scheduler = createTripReminderScheduler(database, push, { logger: { warn() {}, error() {} } });

  expect(REMINDER_HOURS).toEqual([24, 2]);
  expect(await scheduler.tick(new Date('2026-12-14T12:00:00.000Z'))).toEqual({ status: 'ok', sent: 2 });
  expect(await scheduler.tick(new Date('2026-12-14T12:00:00.000Z'))).toEqual({ status: 'ok', sent: 0 });
  expect(sent).toHaveLength(2);
  expect(sent.map(({ payload }) => payload.title)).toEqual(['Tu parada es mañana', 'Tu parada empieza pronto']);
});

test('releases a reminder claim when push delivery fails so a later tick can retry', async () => {
  let claimed = false;
  const database = {
    async query(sql) {
      if (sql.includes('select s.id as stop_id')) return { rows: [{ stop_id: 'stop-2', trip_id: 'trip-2', user_id: 'user-2', trip_title: 'Orosi', stop_name: 'Mirador' }] };
      if (sql.includes('insert into rutea.trip_reminder_deliveries')) {
        if (claimed) return { rows: [] };
        claimed = true;
        return { rows: [{ stop_id: 'stop-2' }] };
      }
      if (sql.includes('delete from rutea.trip_reminder_deliveries')) { claimed = false; return { rows: [] }; }
      throw new Error('Unexpected query');
    },
  };
  const scheduler = createTripReminderScheduler(database, { async sendToUser() { return { sent: 0 }; } }, { logger: { warn() {}, error() {} } });
  await scheduler.tick();
  expect(claimed).toBe(false);
});
