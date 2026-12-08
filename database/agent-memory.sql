-- Bloque 3: Memoria personal por usuario en los agentes (idempotente, PostgreSQL y PGlite)

create table if not exists rutea.agent_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users (id) on delete cascade,
  agent_id text not null,
  title text,
  summary text,
  context_ref jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'closed')),
  message_count integer not null default 0 check (message_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rutea.agent_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references rutea.agent_conversations (id) on delete cascade,
  user_id uuid not null references rutea.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists rutea.agent_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references rutea.users (id) on delete cascade,
  kind text not null check (kind in ('preference', 'fact', 'trip', 'interest', 'summary')),
  key text not null,
  value text not null,
  source_agent text,
  confidence numeric(3, 2) not null default 0.80 check (confidence >= 0 and confidence <= 1),
  embedding jsonb,
  pinned boolean not null default false,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index if not exists agent_memories_user_kind_key_uniq
  on rutea.agent_memories (user_id, kind, key) where deleted_at is null;

create index if not exists agent_conversations_user_agent_idx
  on rutea.agent_conversations (user_id, agent_id, updated_at desc);

create index if not exists agent_messages_user_idx
  on rutea.agent_messages (user_id, created_at desc);

create index if not exists agent_messages_expires_idx
  on rutea.agent_messages (expires_at);

create index if not exists agent_memories_user_idx
  on rutea.agent_memories (user_id, updated_at desc);

alter table rutea.user_preferences add column if not exists agent_memory_enabled boolean;
alter table rutea.user_preferences add column if not exists agent_memory_consent_at timestamptz;
alter table rutea.user_preferences add column if not exists agent_greeting_enabled boolean not null default true;
alter table rutea.user_preferences add column if not exists agent_history_retention_days integer not null default 180;
