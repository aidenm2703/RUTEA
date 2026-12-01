insert into rutea.places (
  slug, province_slug, canton_code, name, visit_notes, reviewed_on, category, subtype, address, menu_url, menu_preview
) values
  ('casona-laly-escazu', 'san-jose', 102, 'La Casona de Laly · Escazú',
   'La guía turística de la Municipalidad de Escazú destaca su olla de carne.',
   '2026-12-01', 'restaurant', 'Comida costarricense', 'Centro de Escazú',
   'https://escazu.go.cr/turismo/wp-content/themes/bootstrap-5/img/catalogo.pdf#page=22',
   '[{"dish":"Olla de carne","type":"comida costarricense"}]'::jsonb),
  ('casona-laly-santa-ana', 'san-jose', 109, 'La Casona de Laly · Santa Ana',
   'La sucursal de Santa Ana incluye olla de carne en su menú publicado.',
   '2026-12-01', 'restaurant', 'Comida costarricense', 'Santa Ana',
   'https://www.ubereats.com/cr/store/la-casona-de-laly-santa-ana/K31rpu4VV3-rORLX0-wo9w',
   '[{"dish":"Olla de carne","type":"comida costarricense"}]'::jsonb),
  ('ac-caribbean-la-cali', 'san-jose', 101, 'AC Caribbean · La Cali',
   'Su menú publicado ofrece mogambos de pollo con patacones.',
   '2026-12-01', 'restaurant', 'Comida caribeña', 'La Cali Centro Gastronómico, San José',
   'https://www.ubereats.com/cr/store/ac-caribbean/Ur9ENPvEXzqnO_waie5uzA',
   '[{"dish":"Mogambos","type":"comida caribeña"}]'::jsonb),
  ('totos-food-tibas', 'san-jose', 113, 'Toto’s Food · Tibás',
   'El menú de pedidos ofrece mogambos con papas y salsas.',
   '2026-12-01', 'restaurant', 'Comida para llevar', 'San Juan de Tibás',
   'https://www.ubereats.com/cr/en/store/totos-food-san-jose-cr/Kd3rLp_2VQmHWLq79COyhQ',
   '[{"dish":"Mogambos","type":"comida caribeña"}]'::jsonb)
on conflict (slug) do nothing;

insert into rutea.place_links (place_slug, kind, label, url)
select slug, 'source', 'Fuente del platillo', menu_url from rutea.places
where slug in ('casona-laly-escazu', 'casona-laly-santa-ana', 'ac-caribbean-la-cali', 'totos-food-tibas')
on conflict do nothing;
