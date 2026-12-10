-- Personalización individual de perfil (avatar, banner y biografía) aislada por usuario
alter table rutea.users add column if not exists avatar_url text;
alter table rutea.users add column if not exists banner_url text;
alter table rutea.users add column if not exists banner_caption text;
alter table rutea.users add column if not exists bio text;
