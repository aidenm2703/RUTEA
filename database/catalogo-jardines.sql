insert into rutea.places (slug, province_slug, canton_code, name, visit_notes, reviewed_on, category, subtype, address, services)
values
  ('jardin-botanico-lankester', 'cartago', 301, 'Jardín Botánico Lankester',
   'Centro de la Universidad de Costa Rica dedicado a conservar orquídeas y otras plantas del Neotrópico.',
   '2026-12-01', 'nature', 'Jardín botánico', 'Dulce Nombre, Cartago', '{}'),
  ('jardin-else-kientzler', 'alajuela', 212, 'Jardín Else Kientzler',
   'Jardines tropicales con senderos y colecciones de bromelias, suculentas y otras plantas. Consulta las tarifas vigentes.',
   '2026-12-01', 'nature', 'Jardín botánico', 'Sarchí Norte, 800 m norte del estadio', '{paid,pet_friendly}')
on conflict (slug) do nothing;

insert into rutea.place_links (place_slug, kind, label, url) values
  ('jardin-botanico-lankester', 'official_site', 'Jardín Botánico Lankester · UCR', 'https://jbl.ucr.ac.cr/'),
  ('jardin-else-kientzler', 'official_site', 'Jardín Else Kientzler · visitas y tarifas', 'https://www.elsegarden.com/')
on conflict do nothing;
