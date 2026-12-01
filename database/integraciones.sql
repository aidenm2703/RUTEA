alter table rutea.exchange_rates rename column rate_date to fecha;
alter table rutea.exchange_rates rename column buy to compra;
alter table rutea.exchange_rates rename column sell to venta;
alter table rutea.exchange_rates rename column refreshed_at to fetched_at;
alter table rutea.exchange_rates add column moneda text not null default 'USD';
alter table rutea.exchange_rates add column fuente text not null default 'BCCR';
alter table rutea.exchange_rates drop constraint exchange_rates_pkey;
alter table rutea.exchange_rates add primary key (fecha, moneda);
create table rutea.integration_logs (
  id bigint generated always as identity primary key,
  api text not null, endpoint text not null, status text not null,
  ms integer not null check (ms >= 0), fecha timestamptz not null default now()
);
alter table rutea.integration_logs enable row level security;
