-- Solicitudes de amistad, privacidad de fotos y compartición del resumen anual.
create table if not exists rutea.friendships (
  user_id uuid not null references rutea.users (id) on delete cascade,
  friend_id uuid not null references rutea.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create index if not exists friendships_incoming_idx on rutea.friendships (friend_id, status, created_at desc);
create index if not exists friendships_outgoing_idx on rutea.friendships (user_id, status, created_at desc);

-- place_slug ya enlaza con el catálogo; visited_on permite relacionar la foto con una visita concreta.
alter table rutea.community_photos add column if not exists visited_on date;
update rutea.community_photos set visited_on = created_at::date where visited_on is null;
alter table rutea.community_photos drop constraint if exists community_photos_visibility_check;
alter table rutea.community_photos add constraint community_photos_visibility_check
  check (visibility in ('private', 'friends', 'public'));
alter table rutea.community_photos alter column visited_on set default current_date;
create index if not exists community_photos_owner_visit_idx on rutea.community_photos (user_id, visited_on desc);

create table if not exists rutea.year_review_shares (
  user_id uuid not null references rutea.users (id) on delete cascade,
  review_year smallint not null check (review_year between 2000 and 2200),
  visibility text not null default 'private' check (visibility in ('private', 'friends')),
  updated_at timestamptz not null default now(),
  primary key (user_id, review_year)
);

-- Embeddings como JSONB para mantener compatibilidad con PostgreSQL y PGlite sin extensiones vectoriales.
create table if not exists rutea.catalog_embeddings (
  document_key text primary key,
  document_type text not null check (document_type in ('place', 'glossary', 'province')),
  content text not null,
  embedding jsonb not null,
  updated_at timestamptz not null default now()
);

alter table rutea.friendships enable row level security;
alter table rutea.year_review_shares enable row level security;
alter table rutea.catalog_embeddings enable row level security;
