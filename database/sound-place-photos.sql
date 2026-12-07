alter table rutea.user_preferences
  add column if not exists sound_enabled boolean not null default true;

alter table rutea.places add column if not exists photo_url text;
alter table rutea.places add column if not exists photo_source text;
alter table rutea.places add column if not exists photo_credit text;
alter table rutea.places add column if not exists photo_license text;
alter table rutea.places add column if not exists photo_verified boolean not null default false;

create unique index if not exists places_photo_url_unique_idx
  on rutea.places (photo_url) where photo_url is not null;

with curated(slug, url, credit, license) as (values
  ('sitio-museo-finca-6-palmar-sur-de-osa', '/media/finca-6.jpg', 'Diego Padilla Durán y Mario Roberto Durán Ortiz', 'https://creativecommons.org/licenses/by-sa/4.0/'),
  ('el-avion-manuel-antonio', '/media/el-avion.jpg', 'Steve Knight', 'https://creativecommons.org/licenses/by/4.0/'),
  ('osm-way-371504082', '/media/parque-de-la-paz.jpg', 'Ll1324', 'https://creativecommons.org/publicdomain/zero/1.0/'),
  ('museo-nacional-san-jose', '/media/museo-nacional.jpg', 'David Stanley', 'https://creativecommons.org/licenses/by/4.0/'),
  ('manuel-antonio', '/media/manuel-antonio.jpg', 'David Stanley', 'https://creativecommons.org/licenses/by/4.0/'),
  ('tortuguero', '/media/bosque.jpg', 'David Stanley', 'https://creativecommons.org/licenses/by/4.0/')
)
update rutea.places p set photo_url = c.url, photo_source = 'catalog', photo_credit = c.credit,
  photo_license = c.license, photo_verified = true
from curated c where p.slug = c.slug
  and not exists (select 1 from rutea.places other where other.photo_url = c.url and other.slug <> c.slug);
