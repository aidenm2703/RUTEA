-- Bloque 1: Multiidioma completo (preferencia de idioma y caché persistente de traducciones)

alter table rutea.user_preferences
  add column if not exists language text not null default 'es';

alter table rutea.user_preferences
  drop constraint if exists user_preferences_language_check;

alter table rutea.user_preferences
  add constraint user_preferences_language_check
  check (language in ('es', 'en', 'fr', 'de', 'pt', 'it'));

create table if not exists rutea.content_translations (
  entity_type text not null,
  entity_id text not null,
  lang text not null check (lang in ('es', 'en', 'fr', 'de', 'pt', 'it')),
  field text not null,
  text text not null,
  source text not null default 'ai' check (source in ('manual', 'ai')),
  updated_at timestamptz not null default now(),
  primary key (entity_type, entity_id, lang, field)
);

create index if not exists content_translations_lookup_idx
  on rutea.content_translations (entity_type, lang, entity_id);

create table if not exists rutea.translation_daily_usage (
  usage_date date primary key,
  calls_count integer not null default 0 check (calls_count >= 0),
  updated_at timestamptz not null default now()
);

alter table rutea.content_translations enable row level security;
alter table rutea.translation_daily_usage enable row level security;
