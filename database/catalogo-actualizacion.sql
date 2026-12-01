create index if not exists places_province_name_idx on rutea.places (province_slug, name);
create index if not exists visits_user_date_idx on rutea.visits (user_id, visited_on desc, id);

insert into rutea.places (slug, province_slug, canton_code, name, visit_notes, reviewed_on,
  category, subtype, address, services, cuisine_codes, menu_url, menu_preview, meat_options)
values ('recoleta-freses', 'san-jose', 118, 'Recoleta Café Bistro, Freses',
  'Cafetería en Freses de Curridabat. El establecimiento indica que admite mascotas.',
  '2026-12-01', 'restaurant', 'Cafetería', 'Freses, Curridabat, San José',
  '{pet_friendly}', '{coffee_shop}', 'https://recoletacafe.com/menu-general',
  '[{"dish":"Bowl con elección de pollo o carne","type":"Con carne"},{"dish":"Pescado a la plancha","type":"Pescado"}]', true)
on conflict (slug) do nothing;

insert into rutea.place_links (place_slug, kind, label, url) values
  ('recoleta-freses', 'official_site', 'Ubicación y admisión de mascotas', 'https://recoletacafe.com/'),
  ('volcan-poas-poas', 'official_site', 'SINAC: condiciones de visita y tarifas', 'https://www.sinac.go.cr/es/ac/accvc/pnvp/paginas/default.aspx'),
  ('volcan-irazu-cartago', 'official_site', 'SINAC: sectores y tarifas', 'https://sinac.go.cr/ES/ac/accvc/pnvi/Paginas/default.aspx'),
  ('parque-nacional-cahuita-talamanca', 'official_site', 'SINAC: entradas Playa Blanca y Puerto Vargas', 'https://www.sinac.go.cr/es/ac/aclac/pnc/paginas/default.aspx')
on conflict do nothing;

insert into rutea.place_links (place_slug, kind, label, url)
select slug, 'reservation', 'Reservas oficiales del SINAC', 'https://serviciosenlinea.sinac.go.cr/'
from rutea.places where slug in ('volcan-poas-poas', 'volcan-irazu-cartago', 'manuel-antonio')
on conflict do nothing;

update rutea.places set reviewed_on = '2026-12-01',
  services = case when 'paid' = any(services) then services else array_append(services, 'paid') end
where slug in ('volcan-poas-poas', 'volcan-irazu-cartago');

update rutea.places set reviewed_on = '2026-12-01',
  visit_notes = 'El acceso por Playa Blanca funciona mediante aporte voluntario en efectivo. Puerto Vargas tiene una tarifa de ingreso. Consulta los horarios y condiciones de cada sector en el SINAC.'
where slug = 'parque-nacional-cahuita-talamanca';
