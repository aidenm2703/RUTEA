-- Expansión v2 de RUTEA (normalizada en 3FN, idempotente)

-- 1. Caché persistente para consultas a APIs externas
create table if not exists rutea.external_cache (
  cache_key text primary key,
  provider text not null,
  payload jsonb not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists external_cache_expires_idx on rutea.external_cache (expires_at);

-- 2. Ampliación de bitácora de agentes para especialistas, orquestador y modelo
alter table rutea.ai_agent_runs
  add column if not exists specialist_slug text,
  add column if not exists purpose text,
  add column if not exists model_used text,
  add column if not exists prompt_tokens integer,
  add column if not exists output_tokens integer,
  add column if not exists error_code text;
create index if not exists ai_agent_runs_created_idx on rutea.ai_agent_runs (created_at desc);

-- 3. Precios oficiales de combustibles (RECOPE)
create table if not exists rutea.fuel_prices (
  fecha date not null,
  product_id text not null,
  product_name text not null,
  price_crc numeric(12, 4) not null check (price_crc > 0),
  source text not null default 'RECOPE',
  fetched_at timestamptz not null default now(),
  primary key (fecha, product_id)
);

-- 4. Agenda turística de eventos (3FN)
create table if not exists rutea.events (
  slug text primary key,
  title text not null,
  category text not null check (category in ('concert', 'festival', 'fair', 'exhibition', 'culture', 'family', 'nature', 'community')),
  province_slug text references rutea.provinces (slug),
  canton_code smallint references rutea.cantons (code),
  venue text not null,
  address text,
  latitude numeric(8, 5),
  longitude numeric(8, 5),
  start_date date not null,
  end_date date not null,
  is_free boolean,
  price_notes text,
  family_friendly boolean not null default true,
  description text not null,
  source_name text not null,
  source_url text not null check (source_url like 'https://%'),
  reviewed_on date not null,
  check (end_date >= start_date),
  check ((latitude is null) = (longitude is null))
);
create index if not exists events_dates_idx on rutea.events (start_date, end_date);
create index if not exists events_region_idx on rutea.events (province_slug, canton_code);

insert into rutea.events (
  slug, title, category, province_slug, canton_code, venue, address, latitude, longitude,
  start_date, end_date, is_free, price_notes, family_friendly, description, source_name, source_url, reviewed_on
) values
  ('cascanueces-2026', 'Ballet El Cascanueces', 'culture', 'san-jose', 101,
   'Teatro Popular Melico Salazar', 'Avenida 2, San José', 9.93290, -84.08010,
   '2026-12-04', '2026-12-13', false, 'Entradas en boletería oficial', true,
   'Funciones de ballet clásico del 4 al 13 de diciembre. Consulta horarios y localidades disponibles.',
   'Agenda MCJ', 'https://agenda.mcj.go.cr/evento/ballet-el-cascanueces-teatro-popular-melico-salazar-0', '2026-12-01'),
  ('festival-luz-2026', 'Festival de la Luz', 'festival', 'san-jose', 101,
   'Paseo Colón y Avenida Segunda', 'San José centro', 9.93470, -84.08750,
   '2026-12-12', '2026-12-12', true, 'Actividad pública gratuita', true,
   'Desfile nocturno con carrozas, bandas y espectáculos familiares desde las 6:00 p. m.',
   'Municipalidad de San José', 'https://www.msj.go.cr/docu/Comunicados/CP-Lanzamiento%20Festival%20de%20la%20Luz%20.pdf', '2026-12-01'),
  ('feria-artesania-guayabo-turrialba', 'Encuentro Cultural y Artesanal Valle de Turrialba', 'fair', 'cartago', 305,
   'Parque Central de Turrialba', 'Turrialba, Cartago', 9.90470, -83.68350,
   '2026-12-05', '2026-12-20', true, 'Acceso abierto al parque', true,
   'Feria comunitaria con artesanías locales, productos agrícolas y presentaciones culturales.',
   'Agenda MCJ', 'https://agenda.mcj.go.cr/listado-eventos', '2026-12-02'),
  ('exposicion-esferas-finca-6', 'Recorridos patrimoniales del Diquís', 'exhibition', 'puntarenas', 605,
   'Sitio Museo Finca 6', 'Palmar Sur, Osa', 8.91250, -83.47500,
   '2026-12-01', '2026-12-31', false, 'Tarifa de ingreso Museo Nacional', true,
   'Visitas culturales e interpretación arqueológica sobre las esferas precolombinas del Diquís.',
   'Museo Nacional de Costa Rica', 'https://www.museocostarica.go.cr/visitar/', '2026-12-02'),
  ('jornada-avistamiento-aves-carara', 'Jornada de observación de aves en Pacífico Central', 'nature', 'puntarenas', 611,
   'Parque Nacional Carara', 'Garabito, Puntarenas', 9.78050, -84.60540,
   '2026-12-06', '2026-12-27', false, 'Ingreso SINAC con reserva previa', true,
   'Observación matutina de lapas rojas y aves del bosque de transición con sendero accesible.',
   'SINAC', 'https://www.sinac.go.cr/ES/turismo/Paginas/accinclus.aspx', '2026-12-02')
on conflict (slug) do nothing;

-- 5. Preferencias personalizadas y privacidad por usuario (3FN)
create table if not exists rutea.user_preferences (
  user_id uuid primary key references rutea.users (id) on delete cascade,
  interests text[] not null default '{}',
  dietary_prefs text[] not null default '{}',
  accessibility_needs text[] not null default '{}',
  travel_style text not null default 'balanced' check (travel_style in ('relaxed', 'balanced', 'active', 'family', 'accessible')),
  allow_personalization boolean not null default true,
  passport_visibility text not null default 'private' check (passport_visibility in ('private', 'friends', 'public')),
  updated_at timestamptz not null default now()
);

-- 6. Viajes, paradas, gastos compartidos y equipaje (3FN)
create table if not exists rutea.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  province_slug text references rutea.provinces (slug),
  canton_code smallint references rutea.cantons (code),
  start_date date not null,
  end_date date not null,
  transport_mode text not null default 'car' check (transport_mode in ('car', 'bus', 'shuttle', 'walk', 'mixed')),
  budget_crc numeric(12, 2) check (budget_crc is null or budget_crc >= 0),
  interests text[] not null default '{}',
  travelers_count smallint not null default 1 check (travelers_count between 1 and 30),
  travel_mode_active boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index if not exists trips_user_idx on rutea.trips (user_id, start_date desc);

create table if not exists rutea.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references rutea.trips (id) on delete cascade,
  day_number smallint not null check (day_number between 1 and 60),
  stop_order smallint not null check (stop_order between 1 and 50),
  place_slug text references rutea.places (slug) on delete set null,
  custom_name text,
  latitude numeric(8, 5),
  longitude numeric(8, 5),
  estimated_cost_crc numeric(12, 2) not null default 0 check (estimated_cost_crc >= 0),
  cost_is_estimate boolean not null default true,
  notes text,
  visited_in_trip boolean not null default false,
  check (place_slug is not null or custom_name is not null),
  check ((latitude is null) = (longitude is null))
);
create index if not exists trip_stops_trip_idx on rutea.trip_stops (trip_id, day_number, stop_order);

create table if not exists rutea.trip_expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references rutea.trips (id) on delete cascade,
  user_id uuid not null references rutea.users (id) on delete cascade,
  description text not null check (char_length(description) between 2 and 140),
  category text not null check (category in ('transport', 'fuel', 'food', 'lodging', 'tickets', 'other')),
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'CRC' check (currency in ('CRC', 'USD')),
  is_estimate boolean not null default false,
  paid_by text not null default 'Yo',
  split_between smallint not null default 1 check (split_between between 1 and 30),
  created_at timestamptz not null default now()
);
create index if not exists trip_expenses_trip_idx on rutea.trip_expenses (trip_id, created_at desc);

create table if not exists rutea.packing_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references rutea.trips (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  category text not null default 'general',
  packed boolean not null default false
);

-- 7. Comunidad viajera: rutas compartidas y fotos con moderación y privacidad (3FN)
create table if not exists rutea.shared_routes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  province_slug text references rutea.provinces (slug),
  theme text not null default 'general' check (theme in ('gastronomy', 'nature', 'culture', 'accessible', 'rural', 'free', 'general')),
  duration_days smallint not null default 1 check (duration_days between 1 and 15),
  summary text not null check (char_length(summary) between 10 and 1000),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'oculta')),
  moderation_note text,
  created_at timestamptz not null default now()
);
create index if not exists shared_routes_status_idx on rutea.shared_routes (status, created_at desc);

create table if not exists rutea.shared_route_stops (
  route_id uuid not null references rutea.shared_routes (id) on delete cascade,
  stop_order smallint not null check (stop_order between 1 and 20),
  place_slug text not null references rutea.places (slug) on delete cascade,
  note text,
  primary key (route_id, stop_order)
);

create table if not exists rutea.community_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users (id) on delete cascade,
  place_slug text not null references rutea.places (slug) on delete cascade,
  caption text not null check (char_length(caption) between 3 and 240),
  image_url text not null,
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'oculta')),
  moderation_note text,
  created_at timestamptz not null default now()
);
create index if not exists community_photos_place_idx on rutea.community_photos (place_slug, status, visibility);

-- 8. Reportes de corrección de fichas y accesibilidad + reclamos de negocios (3FN)
create table if not exists rutea.place_corrections (
  id uuid primary key default gen_random_uuid(),
  place_slug text not null references rutea.places (slug) on delete cascade,
  user_id uuid not null references rutea.users (id) on delete cascade,
  field_area text not null check (field_area in ('accessibility', 'hours', 'prices', 'location', 'menu', 'rural_community', 'other')),
  details text not null check (char_length(details) between 5 and 1000),
  source_url text check (source_url is null or source_url like 'https://%'),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  moderator_note text,
  created_at timestamptz not null default now()
);

create table if not exists rutea.business_claims (
  id uuid primary key default gen_random_uuid(),
  place_slug text not null references rutea.places (slug) on delete cascade,
  user_id uuid not null references rutea.users (id) on delete cascade,
  business_legal_id text not null check (char_length(business_legal_id) between 4 and 40),
  contact_note text not null check (char_length(contact_note) between 5 and 500),
  proposed_hours text,
  proposed_website text check (proposed_website is null or proposed_website like 'https://%'),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  reviewed_by uuid references rutea.users (id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- 9. Retos y colecciones del pasaporte digital (sin requerir gasto de dinero)
create table if not exists rutea.passport_challenges (
  slug text primary key,
  title text not null,
  collection text not null check (collection in ('provincias', 'gastronomia', 'naturaleza', 'cultura', 'accesibilidad', 'comunidad')),
  metric text not null check (metric in ('places', 'cantons', 'provinces', 'nature_places', 'culture_places', 'restaurant_places', 'accessible_places', 'reviews_count')),
  threshold smallint not null check (threshold > 0),
  description text not null
);

insert into rutea.passport_challenges (slug, title, collection, metric, threshold, description) values
  ('coleccion-naturaleza-2', 'Guardabosques inicial', 'naturaleza', 'nature_places', 2, 'Registra visitas a 2 destinos de naturaleza o parques.'),
  ('coleccion-naturaleza-5', 'Explorador de biodiversidad', 'naturaleza', 'nature_places', 5, 'Registra visitas a 5 destinos de naturaleza.'),
  ('coleccion-cultura-2', 'Memoria viva', 'cultura', 'culture_places', 2, 'Visita 2 museos, teatros o sitios históricos.'),
  ('coleccion-gastronomia-2', 'Sabor de cantón', 'gastronomia', 'restaurant_places', 2, 'Registra 2 visitas en sodas, cafés o restaurantes.'),
  ('coleccion-accesible-1', 'Turismo para todos', 'accesibilidad', 'accessible_places', 1, 'Visita al menos 1 lugar con accesibilidad documentada.'),
  ('coleccion-comunidad-1', 'Voz viajera', 'comunidad', 'reviews_count', 1, 'Comparte 1 reseña aprobada basada en una visita real.')
on conflict (slug) do nothing;

-- 10. Políticas RLS en tablas nuevas (mismo patrón del proyecto)
alter table rutea.external_cache enable row level security;
alter table rutea.fuel_prices enable row level security;
alter table rutea.events enable row level security;
alter table rutea.user_preferences enable row level security;
alter table rutea.trips enable row level security;
alter table rutea.trip_stops enable row level security;
alter table rutea.trip_expenses enable row level security;
alter table rutea.packing_items enable row level security;
alter table rutea.shared_routes enable row level security;
alter table rutea.shared_route_stops enable row level security;
alter table rutea.community_photos enable row level security;
alter table rutea.place_corrections enable row level security;
alter table rutea.business_claims enable row level security;
alter table rutea.passport_challenges enable row level security;
