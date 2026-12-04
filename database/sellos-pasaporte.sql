-- Sistema de Sellos Coleccionables, Rarezas y Actividad Viajera (3FN, idempotente)
-- Preparado para Costa Rica y expansión internacional por country_code

create table if not exists rutea.stamp_definitions (
  slug text primary key,
  title text not null,
  description text not null,
  collection text not null check (collection in (
    'emblematicos', 'exploracion', 'naturaleza', 'clima', 'movimiento',
    'fauna', 'compania', 'gastronomia', 'cultura', 'transporte',
    'especiales', 'secretos', 'sostenibilidad'
  )),
  rarity text not null check (rarity in ('common', 'uncommon', 'rare', 'legendary')),
  shape text not null default 'circle' check (shape in ('circle', 'scalloped', 'postage', 'customs', 'triangle')),
  tone text not null default 'forest' check (tone in ('forest', 'moss', 'lagoon', 'terracotta', 'earth', 'night')),
  is_secret boolean not null default false,
  country_code text not null default 'CR',
  condition_type text not null,
  condition_key text,
  threshold integer not null default 1 check (threshold > 0)
);

create table if not exists rutea.user_stamps (
  user_id uuid not null references rutea.users (id) on delete cascade,
  stamp_slug text not null,
  unlocked_at timestamptz not null default now(),
  verification_method text not null default 'auto',
  evidence_note text,
  primary key (user_id, stamp_slug)
);
create index if not exists user_stamps_user_idx on rutea.user_stamps (user_id, unlocked_at desc);

create table if not exists rutea.user_activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users (id) on delete cascade,
  activity_date date not null,
  activity_hour smallint check (activity_hour is null or activity_hour between 0 and 23),
  place_slug text references rutea.places (slug) on delete set null,
  canton_code smallint references rutea.cantons (code) on delete set null,
  province_slug text references rutea.provinces (slug) on delete set null,
  country_code text not null default 'CR',
  steps integer not null default 0 check (steps between 0 and 150000),
  distance_km numeric(7, 2) not null default 0 check (distance_km >= 0 and distance_km <= 500),
  elevation_gain boolean not null default false,
  tags text[] not null default '{}',
  weather_condition text,
  temperature_c numeric(4, 1),
  transport_mode text,
  companions text,
  with_pet boolean not null default false,
  gps_verified boolean not null default false,
  notes text check (notes is null or char_length(notes) <= 400),
  created_at timestamptz not null default now()
);
create index if not exists user_activity_logs_user_date_idx on rutea.user_activity_logs (user_id, activity_date desc);

alter table rutea.stamp_definitions enable row level security;
alter table rutea.user_stamps enable row level security;
alter table rutea.user_activity_logs enable row level security;
