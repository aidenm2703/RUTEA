create table if not exists rutea.admin_action_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid references rutea.users(id) on delete set null,
  action text not null check (char_length(action) between 2 and 80),
  entity text not null check (char_length(entity) between 2 and 80),
  entity_id text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_action_logs_created_idx on rutea.admin_action_logs(created_at desc);
alter table rutea.admin_action_logs enable row level security;
