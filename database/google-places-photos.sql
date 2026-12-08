-- Bloque 2: Metadatos de fotos verificadas desde Google Places y cuota diaria (idempotente)

alter table rutea.places add column if not exists google_place_id text;
alter table rutea.places add column if not exists photo_url text;
alter table rutea.places add column if not exists photo_source text;
alter table rutea.places add column if not exists photo_credit text;
alter table rutea.places add column if not exists photo_license text;
alter table rutea.places add column if not exists photo_verified boolean not null default false;

create index if not exists places_google_place_id_idx on rutea.places (google_place_id) where google_place_id is not null;

create table if not exists rutea.google_photo_quota (
  quota_date date primary key,
  calls_count integer not null default 0 check (calls_count >= 0),
  updated_at timestamptz not null default now()
);
