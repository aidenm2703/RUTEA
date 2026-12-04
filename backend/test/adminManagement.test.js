const { PGlite } = require('@electric-sql/pglite');
const admin = require('../src/models/admin.model');

describe('admin management tools', () => {
  let db;

  beforeEach(async () => {
    db = new PGlite();
    await db.exec(`
      create schema rutea;
      create table rutea.provinces (slug text primary key, name text);
      create table rutea.places (slug text primary key, name text, province_slug text, canton_code int, category text, subtype text, address text, latitude numeric, longitude numeric, reviewed_on date, evidence_kind text);
      create table rutea.place_links (place_slug text, kind text, label text, url text);
      create table rutea.users (id uuid primary key, display_name text, email text);
      create table rutea.trips (id uuid primary key, user_id uuid references rutea.users(id), title text, start_date date, end_date date, created_at timestamptz default now());
      create table rutea.trip_stops (id uuid primary key, trip_id uuid references rutea.trips(id) on delete cascade);
      insert into rutea.users values ('00000000-0000-0000-0000-000000000001','Persona de prueba','persona@example.com');
      insert into rutea.places (slug,name,province_slug,reviewed_on) values ('sitio-prueba','Sitio prueba','san-jose',current_date - interval '400 days');
      insert into rutea.trips (id,user_id,title,start_date,end_date) values ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Viaje demo','2026-12-10','2026-12-12');
      insert into rutea.trip_stops values ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002');
    `);
  });

  afterEach(async () => db.close());

  test('flags incomplete and stale catalog records', async () => {
    const report = await admin.catalogQuality(db);
    expect(report.summary).toMatchObject({ total: 1, missing_coordinates: 1, pending_review: 1, missing_sources: 1 });
    expect(report.places[0].slug).toBe('sitio-prueba');
  });

  test('lists, updates and removes trips with cascading stops', async () => {
    const trips = await admin.listTrips(db);
    expect(trips[0]).toMatchObject({ title: 'Viaje demo', email: 'persona@example.com', stops: 1 });
    await admin.updateTrip(db, trips[0].id, { title: 'Viaje editado', startDate: '2026-12-11', endDate: '2026-12-13' });
    expect((await admin.listTrips(db))[0].title).toBe('Viaje editado');
    await admin.deleteTrip(db, trips[0].id);
    expect(await admin.listTrips(db)).toHaveLength(0);
    expect((await db.query('select count(*)::int as total from rutea.trip_stops')).rows[0].total).toBe(0);
  });

  test('exports only allowlisted catalog collections', async () => {
    const rows = await admin.exportCollection(db, 'places');
    expect(rows[0]).toMatchObject({ slug: 'sitio-prueba', name: 'Sitio prueba' });
    await expect(admin.exportCollection(db, 'users')).rejects.toThrow('Exportación no permitida');
  });
});
