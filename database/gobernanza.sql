alter table rutea.users
  add column terms_version text,
  add column terms_accepted_at timestamptz,
  add column email_verified_at timestamptz,
  add column credential_version integer not null default 0;

create table rutea.auth_challenges (
  user_id uuid not null references rutea.users(id) on delete cascade,
  purpose text not null check (purpose in ('verify', 'reset')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  primary key (user_id, purpose)
);

create table rutea.account_removals (
  id bigint generated always as identity primary key,
  removed_at timestamptz not null default now()
);
alter table rutea.auth_challenges enable row level security;
alter table rutea.account_removals enable row level security;
