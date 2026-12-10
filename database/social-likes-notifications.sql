-- Likes persistentes en publicaciones de comunidad (fotos y rutas)
create table if not exists rutea.community_likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users(id) on delete cascade,
  post_type text not null check (post_type in ('photo', 'route')),
  post_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, post_type, post_id)
);

create index if not exists community_likes_post_idx
  on rutea.community_likes (post_type, post_id);

-- Visibilidad sincronizada en rutas compartidas
alter table rutea.shared_routes
  add column if not exists visibility text not null default 'public';

-- Notificaciones para usuarios (interacciones, eventos y avisos de RUTEA)
create table if not exists rutea.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users(id) on delete cascade,
  actor_id uuid references rutea.users(id) on delete set null,
  category text not null check (category in ('interaccion', 'evento', 'aviso')),
  type text not null,
  title text not null,
  body text not null,
  target_type text,
  target_id text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists user_notifications_user_idx
  on rutea.user_notifications (user_id, is_read, created_at desc);
