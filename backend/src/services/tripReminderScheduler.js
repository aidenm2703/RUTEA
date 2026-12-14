const REMINDER_HOURS = [24, 2];

function createTripReminderScheduler(database, pushService, { intervalMs = 60_000, logger = console } = {}) {
  let timer = null;
  let running = false;

  async function tick(now = new Date()) {
    if (pushService.configured === false) return { status: 'not_configured', sent: 0 };
    if (running) return { status: 'already_running', sent: 0 };
    running = true;
    let sent = 0;
    try {
      for (const hours of REMINDER_HOURS) {
        const { rows } = await database.query(`
          select s.id as stop_id, t.id as trip_id, t.user_id, t.title as trip_title,
            coalesce(p.name, s.custom_name, 'Parada de viaje') as stop_name,
            t.start_date + (s.day_number - 1) as stop_date, s.planned_time
          from rutea.trip_stops s
          join rutea.trips t on t.id = s.trip_id
          left join rutea.places p on p.slug = s.place_slug
          where ((t.start_date + (s.day_number - 1) + s.planned_time) at time zone 'America/Costa_Rica')
            between $1::timestamptz + ($2::text || ' hours')::interval - interval '15 minutes'
                and $1::timestamptz + ($2::text || ' hours')::interval + interval '1 minute'
            and not exists (
              select 1 from rutea.trip_reminder_deliveries d
              where d.stop_id = s.id and d.reminder_hours = $2::smallint and d.delivered_at is not null
            )
          order by stop_date, s.planned_time
          limit 100
        `, [now.toISOString(), hours]);

        for (const reminder of rows) {
          // Claim before sending: the primary key prevents duplicate pushes across replicas.
          const claim = await database.query(`
            insert into rutea.trip_reminder_deliveries (stop_id, reminder_hours)
            values ($1, $2)
            on conflict (stop_id, reminder_hours) do update set claimed_at = now()
            where rutea.trip_reminder_deliveries.delivered_at is null
              and rutea.trip_reminder_deliveries.claimed_at < now() - interval '5 minutes'
            returning stop_id
          `, [reminder.stop_id, hours]);
          if (!claim.rows.length) continue;

          const result = await pushService.sendToUser(reminder.user_id, {
            title: hours === 24 ? 'Tu parada es mañana' : 'Tu parada empieza pronto',
            body: `${reminder.stop_name} · ${reminder.trip_title}`,
            url: '/#vista=viajes',
            tag: `rutea-stop-${reminder.stop_id}-${hours}h`,
            data: { tripId: reminder.trip_id, stopId: reminder.stop_id },
          }).catch((error) => {
            logger.warn('[trip-reminders] No se pudo enviar una notificación:', error.name);
            return { sent: 0 };
          });

          if (result.sent > 0) {
            await database.query(
              'update rutea.trip_reminder_deliveries set delivered_at = now() where stop_id = $1 and reminder_hours = $2',
              [reminder.stop_id, hours],
            );
            sent += 1;
          }
          else await database.query(
            'delete from rutea.trip_reminder_deliveries where stop_id = $1 and reminder_hours = $2',
            [reminder.stop_id, hours],
          );
        }
      }
      return { status: 'ok', sent };
    } finally {
      running = false;
    }
  }

  function start() {
    if (timer) return;
    timer = setInterval(() => void tick().catch((error) => logger.error('[trip-reminders] Error del job:', error.code ?? error.name)), intervalMs);
    timer.unref?.();
    void tick().catch((error) => logger.error('[trip-reminders] Error inicial:', error.code ?? error.name));
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  return { tick, start, stop };
}

module.exports = { createTripReminderScheduler, REMINDER_HOURS };
