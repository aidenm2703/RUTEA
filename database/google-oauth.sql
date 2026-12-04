alter table rutea.users alter column password_hash drop not null;
alter table rutea.users add column if not exists google_sub text;
alter table rutea.users add column if not exists auth_provider text not null default 'password';
create unique index if not exists users_google_sub_unique on rutea.users (google_sub) where google_sub is not null;
alter table rutea.users drop constraint if exists users_auth_provider_check;
alter table rutea.users add constraint users_auth_provider_check check (auth_provider in ('password', 'google'));
