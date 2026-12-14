-- Registro de «No me interesa» de las sugerencias de los agentes.
-- Se usa para no repetir un insight descartado y para silenciar a un agente
-- que la persona rechazó varias veces seguidas.
create table if not exists rutea.insight_feedback (
  id bigserial primary key,
  user_id uuid not null references rutea.users (id) on delete cascade,
  insight_id text not null check (char_length(insight_id) <= 120),
  agent_id text not null check (char_length(agent_id) <= 40),
  created_at timestamptz not null default now()
);

create index if not exists insight_feedback_user_idx on rutea.insight_feedback (user_id, created_at desc);
create index if not exists insight_feedback_agent_idx on rutea.insight_feedback (user_id, agent_id, created_at desc);
