async function findOwnedTripForExport(database, tripId, userId) {
  const { rows: [trip] } = await database.query(
    'select id, title, start_date, end_date from rutea.trips where id = $1 and user_id = $2',
    [tripId, userId],
  );
  if (!trip) return null;
  const { rows: stops } = await database.query(`
    select s.id, s.day_number, s.notes, s.custom_name,
      coalesce(p.name, s.custom_name) as place_name,
      coalesce(s.latitude, p.latitude)::float8 as lat,
      coalesce(s.longitude, p.longitude)::float8 as lon,
      p.address, p.province_slug
    from rutea.trip_stops s left join rutea.places p on p.slug = s.place_slug
    where s.trip_id = $1 order by s.day_number, s.stop_order
  `, [tripId]);
  return { ...trip, stops };
}

module.exports = { findOwnedTripForExport };
