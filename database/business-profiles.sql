-- Perfiles comerciales de negocios locales administrados por usuarios con rol business/admin
create table if not exists rutea.business_profiles (
  user_id uuid primary key references rutea.users (id) on delete cascade,
  business_name text not null,
  category text not null default 'restaurant' check (category in ('nature', 'culture', 'restaurant', 'lodging', 'tour', 'craft', 'other')),
  province_slug text references rutea.provinces (slug),
  location_detail text,
  legal_id text,
  description text not null default '',
  hours text,
  phone text,
  website text,
  instagram text,
  accessible_7600 boolean not null default false,
  pet_friendly boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
