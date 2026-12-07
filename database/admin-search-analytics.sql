create table if not exists rutea.admin_search_analytics (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in ('search', 'search_match', 'place_view')),
  search_term text not null default '',
  place_slug text references rutea.places(slug) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists admin_search_analytics_recent_idx
  on rutea.admin_search_analytics (created_at desc);
create index if not exists admin_search_analytics_term_idx
  on rutea.admin_search_analytics (event_type, search_term);
create index if not exists admin_search_analytics_place_idx
  on rutea.admin_search_analytics (event_type, place_slug);
