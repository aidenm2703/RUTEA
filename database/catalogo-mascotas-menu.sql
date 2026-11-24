alter table rutea.places
  add column menu_url text check (menu_url like 'https://%'),
  add column menu_preview jsonb not null default '[]' check (jsonb_typeof(menu_preview) = 'array'),
  add column meat_options boolean;

update rutea.places set meat_options = true,
  menu_url = 'https://www.teva-cr.com/tevacostarica.com/dining/index.html',
  menu_preview = '[{"dish":"Sándwich de falafel","type":"Vegano"},{"dish":"Halloumi frito","type":"Vegetariano"},{"dish":"Schnitzel de pollo","type":"Con carne"}]'
where slug = 'azuleo-manuel-antonio';

update rutea.places set meat_options = false,
  menu_url = 'https://lajamavegana.com/restaurantes-la-jama/'
where slug in ('huacamole-san-pedro', 'la-esquina-vegana');

insert into rutea.places (slug, province_slug, canton_code, name, visit_notes, reviewed_on,
  category, subtype, address, hours, services, cuisine_codes, menu_url, menu_preview)
values ('cafe-meraki-sabana', 'san-jose', 101, 'Café Meraki',
  'Café de especialidad en Sabana Norte. El local reserva una mesa de la terraza para personas con mascotas.',
  '2026-11-24', 'restaurant', 'Cafetería', 'Av. 7, Sabana Norte, San José',
  'Lunes a sábado, de 9:30 a. m. a 7:00 p. m.', '{pet_friendly,wifi,outdoor}', '{coffee_shop}',
  'https://cafemerakicr.com/cafeteria/#menu',
  '[{"dish":"Espresso","type":"Bebida"},{"dish":"Flat white con leche de avena","type":"Bebida"},{"dish":"Sándwich de masa madre","type":"Comida"}]');

insert into rutea.place_links (place_slug, kind, label, url)
values ('cafe-meraki-sabana', 'official_site', 'Sitio oficial, menú y condiciones para mascotas',
 'https://cafemerakicr.com/cafeteria/');
