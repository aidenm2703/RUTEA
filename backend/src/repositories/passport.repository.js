async function getPassport(database, userId) {
  const { rows: [passport] } = await database.query(`
    with visits as (
      select id, visited_on, place_slug, canton_code, province_slug
      from rutea.passport_visits where user_id = $1
    ), progress as (
      select count(distinct place_slug)::integer as places,
        count(distinct canton_code)::integer as cantons,
        count(distinct province_slug)::integer as provinces
      from visits
    )
    select to_jsonb(progress) as progress,
      coalesce((select jsonb_agg(visits order by visited_on desc, id) from visits), '[]') as visits,
      coalesce((select jsonb_agg(stamp order by stamped_on desc, place_slug) from (
        select place_slug, min(visited_on) as stamped_on
        from visits where place_slug is not null group by place_slug
      ) stamp), '[]') as stamps,
      coalesce((select jsonb_agg(badge order by metric, threshold)
        from rutea.badges badge where threshold <= case metric
          when 'places' then progress.places
          when 'cantons' then progress.cantons
          when 'provinces' then progress.provinces end), '[]') as badges
    from progress
  `, [userId]);

  let challenges = [];
  try {
    const { rows } = await database.query(`
      with visits as (
        select distinct v.place_slug, p.category, p.accessibility_features
        from rutea.visits v
        left join rutea.places p on p.slug = v.place_slug
        where v.user_id = $1 and v.place_slug is not null
      ),
      metrics as (
        select
          (select count(distinct place_slug)::int from rutea.passport_visits where user_id = $1) as places,
          (select count(distinct canton_code)::int from rutea.passport_visits where user_id = $1) as cantons,
          (select count(distinct province_slug)::int from rutea.passport_visits where user_id = $1) as provinces,
          count(*) filter (where category = 'nature')::int as nature_places,
          count(*) filter (where category = 'culture')::int as culture_places,
          count(*) filter (where category = 'restaurant')::int as restaurant_places,
          count(*) filter (where cardinality(accessibility_features) > 0)::int as accessible_places,
          (select count(*)::int from rutea.reviews where user_id = $1 and status = 'aprobada') as reviews_count
        from visits
      )
      select c.slug, c.title, c.collection, c.metric, c.threshold, c.description,
        case c.metric
          when 'places' then m.places
          when 'cantons' then m.cantons
          when 'provinces' then m.provinces
          when 'nature_places' then m.nature_places
          when 'culture_places' then m.culture_places
          when 'restaurant_places' then m.restaurant_places
          when 'accessible_places' then m.accessible_places
          when 'reviews_count' then m.reviews_count
        end as current_value
      from rutea.passport_challenges c cross join metrics m
      order by c.collection, c.threshold
    `, [userId]);
    challenges = rows.map((row) => ({
      ...row,
      completed: Number(row.current_value) >= Number(row.threshold),
    }));
  } catch {
    challenges = [];
  }

  let travelStats = { tripsCount: 0, tripDays: 0, visitedStops: 0 };
  let placeDetails = [];
  let categoryCounts = { nature: 0, culture: 0, restaurant: 0, lodging: 0, accessible: 0, reviews: 0 };

  try {
    const [{ rows: tripRows }, { rows: visitDetails }, { rows: reviewRows }] = await Promise.all([
      database.query(`
        select
          count(*)::int as trips_count,
          coalesce(sum((end_date - start_date) + 1), 0)::int as trip_days,
          coalesce((
            select count(*)::int from rutea.trip_stops s
            join rutea.trips t2 on t2.id = s.trip_id
            where t2.user_id = $1 and s.visited_in_trip = true
          ), 0)::int as visited_stops
        from rutea.trips where user_id = $1
      `, [userId]).catch(() => ({ rows: [{ trips_count: 0, trip_days: 0, visited_stops: 0 }] })),
      database.query(`
        select distinct on (v.place_slug)
          v.place_slug,
          min(v.visited_on) over (partition by v.place_slug)::text as stamped_on,
          p.name as place_name,
          p.category,
          p.subtype,
          p.evidence_kind,
          p.province_slug,
          pr.name as province_name,
          p.cuisine_codes,
          p.accessibility_features
        from rutea.visits v
        join rutea.places p on p.slug = v.place_slug
        left join rutea.provinces pr on pr.slug = p.province_slug
        where v.user_id = $1 and v.place_slug is not null
        order by v.place_slug, v.visited_on asc
      `, [userId]).catch(() => ({ rows: [] })),
      database.query(`select count(*)::int as cnt from rutea.reviews where user_id = $1 and status = 'aprobada'`, [userId])
        .catch(() => ({ rows: [{ cnt: 0 }] })),
    ]);

    const t = tripRows[0] ?? {};
    travelStats = {
      tripsCount: Number(t.trips_count ?? 0),
      tripDays: Number(t.trip_days ?? 0),
      visitedStops: Number(t.visited_stops ?? 0),
    };
    placeDetails = visitDetails;
    categoryCounts = {
      nature: visitDetails.filter((d) => d.category === 'nature').length,
      culture: visitDetails.filter((d) => d.category === 'culture').length,
      restaurant: visitDetails.filter((d) => d.category === 'restaurant').length,
      lodging: visitDetails.filter((d) => d.category === 'lodging').length,
      accessible: visitDetails.filter((d) => Array.isArray(d.accessibility_features) && d.accessibility_features.length > 0).length,
      reviews: Number(reviewRows[0]?.cnt ?? 0),
    };
  } catch {
    // Keep safe defaults on minimal test schemas
  }

  const prog = passport.progress ?? { places: 0, cantons: 0, provinces: 0 };
  const lastVisitDate = passport.visits?.[0]?.visited_on ?? null;

  const milestoneStamps = [
    {
      id: 'sello-primer-destino',
      category: 'territorio',
      shape: 'circle',
      tone: 'forest',
      topLabel: 'COSTA RICA · RUTEA',
      title: 'PRIMER DESTINO',
      actionText: 'Registró su primer lugar visitado',
      bottomLabel: `${prog.places}/1 LUGAR`,
      earned: prog.places >= 1,
      current: prog.places,
      threshold: 1,
      date: prog.places >= 1 ? lastVisitDate : null,
      howToEarn: 'Registrá tu primera visita en un lugar de Costa Rica.',
    },
    {
      id: 'sello-sendero-vivo',
      category: 'actividad',
      shape: 'scalloped',
      tone: 'moss',
      topLabel: 'NATURALEZA VIVA',
      title: 'SENDERO Y BOSQUE',
      actionText: 'Exploró 2 parques o reservas naturales',
      bottomLabel: `${categoryCounts.nature}/2 PARQUES`,
      earned: categoryCounts.nature >= 2,
      current: categoryCounts.nature,
      threshold: 2,
      date: categoryCounts.nature >= 2 ? lastVisitDate : null,
      howToEarn: 'Visitá 2 parques nacionales, reservas o jardines naturales.',
    },
    {
      id: 'sello-comida-tipica',
      category: 'gastronomia',
      shape: 'postage',
      tone: 'terracotta',
      topLabel: 'SABOR TICO · CR',
      title: 'COMIDA TÍPICA',
      actionText: 'Probó gastronomía local en ruta',
      bottomLabel: `${categoryCounts.restaurant}/1 SODA O CAFÉ`,
      earned: categoryCounts.restaurant >= 1,
      current: categoryCounts.restaurant,
      threshold: 1,
      date: categoryCounts.restaurant >= 1 ? lastVisitDate : null,
      howToEarn: 'Registrá una visita en una soda, café o restaurante típico.',
    },
    {
      id: 'sello-ruta-gastronomica',
      category: 'gastronomia',
      shape: 'circle',
      tone: 'earth',
      topLabel: 'RUTA DEL SABOR',
      title: 'SABOR DE CANTÓN',
      actionText: 'Visitó 3 sabores locales distintos',
      bottomLabel: `${categoryCounts.restaurant}/3 SABORES`,
      earned: categoryCounts.restaurant >= 3,
      current: categoryCounts.restaurant,
      threshold: 3,
      date: categoryCounts.restaurant >= 3 ? lastVisitDate : null,
      howToEarn: 'Registrá visitas en 3 sodas, cafés o restaurantes de Costa Rica.',
    },
    {
      id: 'sello-memoria-cultural',
      category: 'actividad',
      shape: 'triangle',
      tone: 'lagoon',
      topLabel: 'PATRIMONIO CR',
      title: 'MEMORIA VIVA',
      actionText: 'Visitó 2 museos o sitios históricos',
      bottomLabel: `${categoryCounts.culture}/2 SITIOS`,
      earned: categoryCounts.culture >= 2,
      current: categoryCounts.culture,
      threshold: 2,
      date: categoryCounts.culture >= 2 ? lastVisitDate : null,
      howToEarn: 'Visitá 2 museos, teatros o monumentos históricos.',
    },
    {
      id: 'sello-tiempo-viaje-3d',
      category: 'viaje',
      shape: 'customs',
      tone: 'night',
      topLabel: 'TIEMPO EN RUTA',
      title: '3 DÍAS DE VIAJE',
      actionText: 'Acumuló 3 o más días planificados',
      bottomLabel: `${travelStats.tripDays}/3 DÍAS`,
      earned: travelStats.tripDays >= 3,
      current: travelStats.tripDays,
      threshold: 3,
      date: travelStats.tripDays >= 3 ? lastVisitDate : null,
      howToEarn: 'Planificá viajes que sumen al menos 3 días en Mis Viajes.',
    },
    {
      id: 'sello-semana-pura-vida',
      category: 'viaje',
      shape: 'customs',
      tone: 'forest',
      topLabel: 'EXPEDICIÓN LARGA',
      title: '7 DÍAS PURA VIDA',
      actionText: 'Acumuló 7+ días de expedición',
      bottomLabel: `${travelStats.tripDays}/7 DÍAS`,
      earned: travelStats.tripDays >= 7,
      current: travelStats.tripDays,
      threshold: 7,
      date: travelStats.tripDays >= 7 ? lastVisitDate : null,
      howToEarn: 'Acumulá 7 o más días de recorrido en tus viajes planificados.',
    },
    {
      id: 'sello-turismo-accesible',
      category: 'actividad',
      shape: 'scalloped',
      tone: 'lagoon',
      topLabel: 'LEY 7600 · CR',
      title: 'RUTA ACCESIBLE',
      actionText: 'Visitó un destino accesible verificado',
      bottomLabel: `${categoryCounts.accessible}/1 DESTINO`,
      earned: categoryCounts.accessible >= 1,
      current: categoryCounts.accessible,
      threshold: 1,
      date: categoryCounts.accessible >= 1 ? lastVisitDate : null,
      howToEarn: 'Registrá una visita en un lugar con accesibilidad documentada.',
    },
    {
      id: 'sello-cinco-cantones',
      category: 'territorio',
      shape: 'postage',
      tone: 'moss',
      topLabel: 'TERRITORIO TICO',
      title: '5 CANTONES',
      actionText: 'Recorrió 5 cantones de Costa Rica',
      bottomLabel: `${prog.cantons}/5 CANTONES`,
      earned: prog.cantons >= 5,
      current: prog.cantons,
      threshold: 5,
      date: prog.cantons >= 5 ? lastVisitDate : null,
      howToEarn: 'Registrá visitas en 5 cantones diferentes del país.',
    },
    {
      id: 'sello-siete-provincias',
      category: 'territorio',
      shape: 'circle',
      tone: 'terracotta',
      topLabel: 'COSTA RICA COMPLETA',
      title: '7 PROVINCIAS',
      actionText: 'Selló las 7 provincias del país',
      bottomLabel: `${prog.provinces}/7 PROVINCIAS`,
      earned: prog.provinces >= 7,
      current: prog.provinces,
      threshold: 7,
      date: prog.provinces >= 7 ? lastVisitDate : null,
      howToEarn: 'Visitá al menos un destino en cada una de las 7 provincias.',
    },
    {
      id: 'sello-voz-viajera',
      category: 'comunidad',
      shape: 'triangle',
      tone: 'earth',
      topLabel: 'COMUNIDAD RUTEA',
      title: 'VOZ VIAJERA',
      actionText: 'Compartió una reseña verificada',
      bottomLabel: `${categoryCounts.reviews}/1 RESEÑA`,
      earned: categoryCounts.reviews >= 1,
      current: categoryCounts.reviews,
      threshold: 1,
      date: categoryCounts.reviews >= 1 ? lastVisitDate : null,
      howToEarn: 'Publicá una reseña aprobada basada en tu visita real.',
    },
  ];

  const placeShapeByCategory = {
    nature: 'scalloped',
    culture: 'postage',
    restaurant: 'circle',
    lodging: 'customs',
  };
  const placeToneByCategory = {
    nature: 'forest',
    culture: 'lagoon',
    restaurant: 'terracotta',
    lodging: 'earth',
  };
  const placeActionByCategory = {
    nature: 'Exploró naturaleza en',
    culture: 'Visitó patrimonio en',
    restaurant: 'Degustó sabor local en',
    lodging: 'Se hospedó y descansó en',
  };

  const EMBLEMATIC_SLUGS = new Set([
    'teatro-nacional-san-jose',
    'museo-nacional-san-jose',
    'museo-de-arte-costarricense',
    'museo-historico-cultural-juan-santamaria-alajuela',
    'museo-de-cultura-popular-santa-lucia-de-barva',
    'volcan-poas-poas',
    'volcan-irazu-cartago',
    'volcan-turrialba',
    'rincon-de-la-vieja-sector-las-pailas',
    'parque-nacional-cahuita-talamanca',
    'parque-nacional-carara',
    'manuel-antonio',
    'tortuguero',
    'monumento-guayabo',
    'sitio-museo-finca-6-palmar-sur-de-osa',
    'fortin-heredia',
    'jardin-botanico-lankester',
    'orosi-paraiso',
    'centro-de-nicoya',
    'puerto-limon',
    'mercado-de-puntarenas-ciudad-de-puntarenas',
    'el-avion-manuel-antonio',
    'ruta-de-cafe-en-heredia',
  ]);
  const EMBLEMATIC_NAME_RE = /\b(parque nacional|monumento nacional|reserva biologica|volcan |teatro nacional|museo nacional|museo del jade|museo de arte costarricense|jardin botanico lankester|fortin de heredia|finca 6|catarata la fortuna|rio celeste|bosque nuboso monteverde|basilica de los angeles|isla tortuga|corcovado|arenal|poas|irazu|manuel antonio|tortuguero|cahuita|carara|guayabo|rincon de la vieja)\b/i;

  const isEmblematic = (row) => {
    if (EMBLEMATIC_SLUGS.has(row.place_slug)) return true;
    if (row.evidence_kind === 'editorial' && ['nature', 'culture'].includes(row.category)) return true;
    const norm = String(row.place_name || '').normalize('NFD').replace(/\p{Diacritic}/gu, '');
    return EMBLEMATIC_NAME_RE.test(norm);
  };

  const visitedEmblematicMap = new Map();
  for (const d of placeDetails) {
    if (isEmblematic(d)) visitedEmblematicMap.set(d.place_slug, d);
  }

  // Iconic showcase landmarks (shown locked until visited, unlocked with date when visited!)
  const ICONIC_SHOWCASE = [
    { slug: 'volcan-poas-poas', name: 'Volcán Poás', province: 'Alajuela', category: 'nature', shape: 'circle', tone: 'forest' },
    { slug: 'manuel-antonio', name: 'P.N. Manuel Antonio', province: 'Puntarenas', category: 'nature', shape: 'scalloped', tone: 'moss' },
    { slug: 'teatro-nacional-san-jose', name: 'Teatro Nacional', province: 'San José', category: 'culture', shape: 'postage', tone: 'terracotta' },
    { slug: 'monumento-guayabo', name: 'Monumento Guayabo', province: 'Cartago', category: 'culture', shape: 'triangle', tone: 'earth' },
    { slug: 'tortuguero', name: 'P.N. Tortuguero', province: 'Limón', category: 'nature', shape: 'scalloped', tone: 'lagoon' },
    { slug: 'rincon-de-la-vieja-sector-las-pailas', name: 'Rincón de la Vieja', province: 'Guanacaste', category: 'nature', shape: 'customs', tone: 'night' },
    { slug: 'fortin-heredia', name: 'El Fortín de Heredia', province: 'Heredia', category: 'culture', shape: 'circle', tone: 'terracotta' },
    { slug: 'jardin-botanico-lankester', name: 'Jardín Lankester', province: 'Cartago', category: 'nature', shape: 'scalloped', tone: 'forest' },
  ];

  const iconicSlugs = new Set(ICONIC_SHOWCASE.map((item) => item.slug));

  const iconicStamps = ICONIC_SHOWCASE.map((item) => {
    const visited = visitedEmblematicMap.get(item.slug);
    return {
      id: `emblematico-${item.slug}`,
      placeSlug: item.slug,
      category: 'lugar',
      shape: item.shape,
      tone: item.tone,
      topLabel: `${item.province.toUpperCase()} · EMBLEMÁTICO`,
      title: item.name.toUpperCase(),
      actionText: visited ? `Visitó ${item.name}` : `Destino emblemático: ${item.name}`,
      bottomLabel: visited?.stamped_on ? String(visited.stamped_on).slice(0, 10) : item.province.toUpperCase(),
      earned: Boolean(visited),
      current: visited ? 1 : 0,
      threshold: 1,
      date: visited?.stamped_on ? String(visited.stamped_on).slice(0, 10) : null,
      howToEarn: `Visitá ${item.name} (${item.province}) y registrá tu visita en tu pasaporte.`,
    };
  });

  // Plus any OTHER emblematic/popular Costa Rica landmark the user visited
  const extraEmblematicStamps = [...visitedEmblematicMap.values()]
    .filter((d) => !iconicSlugs.has(d.place_slug))
    .map((d) => ({
      id: `lugar-${d.place_slug}`,
      placeSlug: d.place_slug,
      category: 'lugar',
      shape: placeShapeByCategory[d.category] || 'circle',
      tone: placeToneByCategory[d.category] || 'forest',
      topLabel: `${(d.province_name || 'COSTA RICA').toUpperCase()} · EMBLEMÁTICO`,
      title: d.place_name.toUpperCase().slice(0, 26),
      actionText: `${placeActionByCategory[d.category] || 'Visitó'} ${d.place_name}`,
      bottomLabel: d.stamped_on ? String(d.stamped_on).slice(0, 10) : 'VERIFICADO',
      earned: true,
      current: 1,
      threshold: 1,
      date: d.stamped_on ? String(d.stamped_on).slice(0, 10) : null,
      howToEarn: `Sello emblemático obtenido por tu visita a ${d.place_name}.`,
    }));

  return {
    ...passport,
    challenges,
    travelStats,
    earnedStamps: [...extraEmblematicStamps, ...iconicStamps, ...milestoneStamps],
  };
}

async function addVisit(database, userId, visit) {
  const { rowCount } = await database.query(`
    insert into rutea.visits (user_id, place_slug, canton_code, province_slug, visited_on)
    values ($1, $2, $3, $4, $5)
    on conflict (user_id, place_slug, canton_code, province_slug, visited_on) do nothing
  `, [userId, visit.placeSlug, visit.cantonCode, visit.provinceSlug, visit.visitedOn]);
  return rowCount === 1;
}

module.exports = { getPassport, addVisit };
