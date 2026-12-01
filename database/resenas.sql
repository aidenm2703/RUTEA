create table rutea.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users(id) on delete cascade,
  place_slug text not null references rutea.places(slug) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 3 and 1500),
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'oculta')),
  moderation_note text,
  created_at timestamptz not null default now(),
  unique (user_id, place_slug)
);
create index reviews_place_status on rutea.reviews(place_slug, status, created_at desc);
create table rutea.review_reports (
  review_id uuid not null references rutea.reviews(id) on delete cascade,
  user_id uuid not null references rutea.users(id) on delete cascade,
  reason text not null check (reason in ('spam', 'ofensa', 'publicidad', 'otro')),
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
create table rutea.favorites (
  user_id uuid not null references rutea.users(id) on delete cascade,
  place_slug text not null references rutea.places(slug) on delete cascade,
  primary key (user_id, place_slug)
);
create index favorites_place on rutea.favorites(place_slug);
alter table rutea.reviews enable row level security;
alter table rutea.review_reports enable row level security;
alter table rutea.favorites enable row level security;

create view rutea.place_recommendations with (security_invoker = true) as
with visits as (
  select place_slug, count(distinct user_id)::int as count
  from rutea.visits where place_slug is not null group by place_slug
), favorites as (
  select place_slug, count(*)::int as count from rutea.favorites group by place_slug
), scores as (
  select place_slug, count(*)::int as count, avg(rating) as average
  from rutea.reviews where status = 'aprobada' group by place_slug
)
select p.slug, p.name, v.count as visitors, f.count as favorites, s.count as reviews,
  (v.count + 2 * f.count + 3 * s.count * s.average / 5)::numeric as score
from rutea.places p
join visits v on v.place_slug = p.slug
join favorites f on f.place_slug = p.slug
join scores s on s.place_slug = p.slug
where p.reviewed_on is not null and p.evidence_kind is distinct from 'openstreetmap'
  and exists (select 1 from rutea.place_links l where l.place_slug = p.slug and l.kind = 'official_site')
  and v.count >= 2 and s.count >= 2 and s.average >= 4;
