alter table rutea.trip_stops
  add column if not exists planned_time time not null default '09:00';

create table if not exists rutea.trip_reminder_deliveries (
  stop_id uuid not null references rutea.trip_stops(id) on delete cascade,
  reminder_hours smallint not null check (reminder_hours in (24, 2)),
  claimed_at timestamptz not null default now(),
  delivered_at timestamptz,
  primary key (stop_id, reminder_hours)
);

alter table rutea.trip_reminder_deliveries enable row level security;
