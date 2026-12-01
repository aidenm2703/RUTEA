insert into rutea.places (
  slug, province_slug, canton_code, name, visit_notes, reviewed_on, category, subtype, address, menu_url
) values (
  'el-avion-manuel-antonio', 'puntarenas', 606, 'Restaurante El Avión',
  'El restaurante y bar de Manuel Antonio incorpora un avión de carga C-123.',
  '2026-12-01', 'restaurant', 'Restaurante y bar', 'Manuel Antonio, Quepos, Puntarenas',
  'https://elavion.net/es/menuu'
) on conflict (slug) do nothing;

insert into rutea.place_links (place_slug, kind, label, url)
values ('el-avion-manuel-antonio', 'official_site', 'Sitio del restaurante', 'https://elavion.net/es')
on conflict do nothing;
