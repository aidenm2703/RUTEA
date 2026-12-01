create table rutea.exchange_rates (
  rate_date date primary key,
  buy numeric(12, 4) not null check (buy > 0),
  sell numeric(12, 4) not null check (sell > 0),
  refreshed_at timestamptz not null default now()
);
alter table rutea.exchange_rates enable row level security;
