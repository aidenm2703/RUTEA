create table if not exists rutea.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references rutea.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on rutea.push_subscriptions (user_id);
alter table rutea.push_subscriptions enable row level security;
