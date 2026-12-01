alter table rutea.places
  add column google_place_id text check (google_place_id ~ '^[A-Za-z0-9_-]{1,255}$'),
  add column match_status text not null default 'revisar' check (match_status in ('revisar', 'verificado')),
  add constraint verified_google_place check ((match_status = 'verificado') = (google_place_id is not null));
