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
      create table rutea.shared_routes (id uuid primary key, title text, summary text, theme text, province_slug text, duration_days int, created_at timestamptz default now(), user_id uuid, status text);
      create table rutea.community_photos (id uuid primary key, place_slug text, caption text, image_url text, created_at timestamptz default now(), user_id uuid, status text, visibility text);
      create table rutea.place_corrections (id uuid primary key, place_slug text, field_area text, details text, source_url text, created_at timestamptz default now(), user_id uuid, status text);
      create table rutea.business_claims (id uuid primary key, place_slug text, contact_note text, business_legal_id text, proposed_hours text, proposed_website text, created_at timestamptz default now(), user_id uuid, status text, reviewed_by uuid, reviewed_at timestamptz);
      insert into rutea.users values ('00000000-0000-0000-0000-000000000001','Persona de prueba','persona@example.com');
      insert into rutea.places (slug,name,province_slug,reviewed_on) values ('sitio-prueba','Sitio prueba','san-jose',current_date - interval '400 days');
      insert into rutea.trips (id,user_id,title,start_date,end_date) values ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Viaje demo','2026-12-10','2026-12-12');
      insert into rutea.trip_stops values ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002');
      insert into rutea.community_photos values ('00000000-0000-0000-0000-000000000004','sitio-prueba','Foto del sendero','https://example.com/photo.jpg',now(),'00000000-0000-0000-0000-000000000001','pendiente','public');
      insert into rutea.business_claims values ('00000000-0000-0000-0000-000000000005','sitio-prueba','Soy el encargado','1234567890',null,'https://example.com',now(),'00000000-0000-0000-0000-000000000001','pendiente',null,null);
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

  test('moderates community contributions and masks business identifiers', async () => {
    const queue = await admin.listCommunityQueue(db);
    expect(queue.photos).toHaveLength(1);
    expect(queue.claims[0]).toMatchObject({ legal_id_last4: '7890' });
    expect(queue.claims[0]).not.toHaveProperty('business_legal_id');
    const reviewed = await admin.moderateCommunityItem(db, 'claim', queue.claims[0].id, 'aprobada', '00000000-0000-0000-0000-000000000001');
    expect(reviewed.status).toBe('aprobada');
    expect(await admin.moderateCommunityItem(db, 'claim', queue.claims[0].id, 'aprobada', '00000000-0000-0000-0000-000000000001')).toBeNull();
  });
});
