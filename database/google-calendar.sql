create table if not exists rutea.google_calendar_connections (
  user_id uuid primary key references rutea.users(id) on delete cascade,
  refresh_token_ciphertext text not null,
  calendar_id text not null default 'primary',
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rutea.google_calendar_oauth_states (
  state_hash text primary key,
  user_id uuid not null references rutea.users(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists google_calendar_oauth_states_expiry_idx
  on rutea.google_calendar_oauth_states(expires_at);

create table if not exists rutea.google_calendar_events (
  stop_id uuid primary key references rutea.trip_stops(id) on delete cascade,
  trip_id uuid not null references rutea.trips(id) on delete cascade,
  user_id uuid not null references rutea.users(id) on delete cascade,
  google_event_id text not null,
  updated_at timestamptz not null default now(),
  unique(user_id, google_event_id)
);
create index if not exists google_calendar_events_trip_idx
  on rutea.google_calendar_events(user_id, trip_id);

alter table rutea.google_calendar_connections enable row level security;
alter table rutea.google_calendar_oauth_states enable row level security;
alter table rutea.google_calendar_events enable row level security;
