const { Router } = require('express');
const { packingRules } = require('../services/weatherService');
const proximity = require('../services/proximityService');
const { createTripExportController } = require('../controllers/tripExport.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

function createTripsRouter(database, { routing, recope, exchange, weather, googleCalendar }) {
  const router = Router();
  const exportController = createTripExportController(database);
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.get('/fuel-prices', async (_request, response) => {
    const fuel = await recope.getFuelPrices();
    return response.json({ fuel });
  });

  router.get('/:id/export.ics', asyncHandler(exportController.exportIcs));

  router.post('/route-estimate', async (request, response) => {
    const { points, profile = 'driving-car', fuelProduct = 'SUPER', litersPer100Km = 8.5, entranceFeesCrc = 0, travelersCount = 1 } = request.body ?? {};
    if (!Array.isArray(points) || points.length < 2 || points.length > 10
      || !points.every((p) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lon)))) {
      return response.status(400).json({ error: 'Envía entre 2 y 10 puntos con latitud y longitud válidas.' });
    }
    const consumption = Number(litersPer100Km);
    const fees = Number(entranceFeesCrc);
    const people = Number(travelersCount);
    if (!Number.isFinite(consumption) || consumption < 0 || consumption > 40
      || !Number.isFinite(fees) || fees < 0
      || !Number.isInteger(people) || people < 1 || people > 30) {
      return response.status(400).json({ error: 'Revisa el consumo de combustible, entradas o número de viajeros.' });
    }

    const [route, fuelData, rateData] = await Promise.all([
      routing.calculateRoute(points.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) })), profile),
      recope.getFuelPrices().catch(() => null),
      exchange.get().catch(() => null),
    ]);

    const matchedFuel = fuelData?.products?.find((p) => p.name.toUpperCase().includes(String(fuelProduct).toUpperCase()))
      ?? fuelData?.products?.[0] ?? null;

    const litersEstimated = profile === 'driving-car' ? Number(((route.distanceKm / 100) * consumption).toFixed(2)) : 0;
    const fuelCostCrc = matchedFuel && litersEstimated > 0 ? Math.round(litersEstimated * matchedFuel.priceCrc) : 0;
    const totalCrc = Math.round(fuelCostCrc + fees);
    const perPersonCrc = Math.round(totalCrc / people);
    const sellRate = rateData?.venta || null;

    return response.json({
      route,
      fuel: {
        officialPrices: fuelData?.products ?? [],
        priceDate: matchedFuel?.effectiveDate ?? null,
        stale: Boolean(fuelData?.stale),
        selectedProduct: matchedFuel?.name ?? null,
        pricePerLiterCrc: matchedFuel?.priceCrc ?? null,
        litersEstimated,
        estimatedFuelCostCrc: fuelCostCrc,
      },
      costs: {
        entranceFeesCrc: Math.round(fees),
        totalCrc,
        perPersonCrc,
        totalUsd: sellRate ? Number((totalCrc / sellRate).toFixed(2)) : null,
        perPersonUsd: sellRate ? Number((perPersonCrc / sellRate).toFixed(2)) : null,
        exchangeRate: rateData,
        labels: {
          fuelUnitPrice: matchedFuel ? 'Precio oficial RECOPE' : 'Desconocido',
          fuelConsumption: 'Estimación según consumo indicado',
          entranceFees: fees > 0 ? 'Monto indicado por el usuario / ficha' : 'Sin monto indicado',
        },
      },
    });
  });

  router.post('/:id/optimize', async (request, response) => {
    if (!uuid.test(request.params.id)) return response.status(400).json({ error: 'Viaje inválido.' });
    const trip = await loadTrip(request.params.id, request.user.id);
    if (!trip) return response.status(404).json({ error: 'Viaje no encontrado.' });
    const { dayNumber, litersPer100Km = 8.5, fuelProduct = 'SUPER' } = request.body ?? {};
    if (dayNumber != null && (!Number.isInteger(Number(dayNumber)) || Number(dayNumber) < 1 || Number(dayNumber) > 60)) {
      return response.status(400).json({ error: 'Día de itinerario inválido.' });
    }
    const consumption = Number(litersPer100Km);
    if (!Number.isFinite(consumption) || consumption < 0 || consumption > 40) {
      return response.status(400).json({ error: 'Consumo de combustible inválido.' });
    }
    const days = [...new Set(trip.stops.map((stop) => stop.day_number))]
      .filter((day) => dayNumber == null || Number(day) === Number(dayNumber));
    let totalRoadKm = 0;
    const optimized = [];
    for (const day of days) {
      const stops = trip.stops.filter((stop) => Number(stop.day_number) === Number(day));
      const withCoords = stops.filter((stop) => stop.lat != null && stop.lon != null);
      if (withCoords.length < 2) {
        optimized.push(...stops);
        continue;
      }
      const result = proximity.optimizeNearestNeighbor(withCoords);
      const withoutCoords = stops.filter((stop) => stop.lat == null || stop.lon == null);
      const ordered = [...result.stops, ...withoutCoords];
      for (let index = 0; index < ordered.length; index++) {
        await database.query('update rutea.trip_stops set stop_order = $1 where id = $2 and trip_id = $3',
          [index + 1, ordered[index].id, trip.id]);
      }
      optimized.push(...ordered);
      for (let index = 1; index < result.stops.length; index++) {
        const leg = await routing.calculateRoute([
          { lat: result.stops[index - 1].lat, lon: result.stops[index - 1].lon },
          { lat: result.stops[index].lat, lon: result.stops[index].lon },
        ], trip.transport_mode === 'walk' ? 'foot-walking' : 'driving-car');
        totalRoadKm += leg.distanceKm;
      }
    }
    const fuel = await recope.getFuelPrices().catch(() => null);
    const product = fuel?.products?.find((item) => item.name.toUpperCase().includes(String(fuelProduct).toUpperCase()))
      ?? fuel?.products?.[0] ?? null;
    const liters = trip.transport_mode === 'walk' ? 0 : Number((totalRoadKm * consumption / 100).toFixed(2));
    return response.json({
      trip: await loadTrip(trip.id, request.user.id),
      optimizedBy: 'Turf nearest-neighbor',
      distanceKm: Number(totalRoadKm.toFixed(2)),
      fuel: { product: product?.name ?? null, priceDate: product?.effectiveDate ?? null,
        estimatedLiters: liters, estimatedCostCrc: product ? Math.round(liters * product.priceCrc) : null },
      message: optimized.length ? 'Orden de paradas optimizado por día.' : 'No hay suficientes paradas para optimizar.',
    });
  });

  async function loadTrip(tripId, userId) {
    const { rows: [trip] } = await database.query(
      'select * from rutea.trips where id = $1 and user_id = $2',
      [tripId, userId],
    );
    if (!trip) return null;
    const [{ rows: stops }, { rows: expenses }, { rows: packing }] = await Promise.all([
      database.query(`
        select s.*, p.name as place_name, p.category as place_category, p.canton_code as place_canton,
          coalesce(s.latitude, p.latitude)::float8 as lat, coalesce(s.longitude, p.longitude)::float8 as lon
        from rutea.trip_stops s left join rutea.places p on p.slug = s.place_slug
        where s.trip_id = $1 order by s.day_number, s.stop_order
      `, [tripId]),
      database.query('select * from rutea.trip_expenses where trip_id = $1 order by created_at desc', [tripId]),
      database.query('select * from rutea.packing_items where trip_id = $1 order by category, label', [tripId]),
    ]);
    return { ...trip, stops, expenses, packing };
  }

  router.get('/', async (request, response) => {
    const { rows } = await database.query(
      `select t.*,
        (select count(*)::int from rutea.trip_stops s where s.trip_id = t.id) as stops_count,
        (select coalesce(sum(case when e.currency = 'CRC' then e.amount else 0 end), 0)::float8 from rutea.trip_expenses e where e.trip_id = t.id) as spent_crc
       from rutea.trips t where t.user_id = $1 order by t.start_date desc, t.created_at desc`,
      [request.user.id],
    );
    return response.json({ trips: rows });
  });

  router.post('/', async (request, response) => {
    const { title, provinceSlug = null, cantonCode = null, startDate, endDate, transportMode = 'car', budgetCrc = null, interests = [], travelersCount = 1, stopSlugs = [] } = request.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 2 || title.length > 120
      || !isoDate.test(String(startDate)) || !isoDate.test(String(endDate)) || String(endDate) < String(startDate)
      || !['car', 'bus', 'shuttle', 'walk', 'mixed'].includes(transportMode)
      || !Number.isInteger(Number(travelersCount)) || Number(travelersCount) < 1 || Number(travelersCount) > 30) {
      return response.status(400).json({ error: 'Revisa título, fechas, transporte y cantidad de viajeros.' });
    }
    const { rows: [trip] } = await database.query(
      `insert into rutea.trips (user_id, title, province_slug, canton_code, start_date, end_date, transport_mode, budget_crc, interests, travelers_count)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning *`,
      [
        request.user.id,
        title.trim(),
        provinceSlug || null,
        cantonCode ? Number(cantonCode) : null,
        startDate,
        endDate,
        transportMode,
        budgetCrc != null && budgetCrc !== '' ? Number(budgetCrc) : null,
        Array.isArray(interests) ? interests.slice(0, 8).map(String) : [],
        Number(travelersCount),
      ],
    );
    if (Array.isArray(stopSlugs) && stopSlugs.length) {
      const days = Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1);
      for (let i = 0; i < Math.min(stopSlugs.length, 20); i++) {
        const dayNum = Math.min(days, Math.floor((i * days) / Math.max(stopSlugs.length, 1)) + 1);
        await database.query(
          `insert into rutea.trip_stops (trip_id, day_number, stop_order, place_slug)
           select $1, $2, $3, slug from rutea.places where slug = $4`,
          [trip.id, dayNum, i + 1, String(stopSlugs[i])],
        );
      }
    }
    // Seed intelligent packing items if canton weather is available
    if (cantonCode) {
      const fc = await weather.forCanton(Number(cantonCode), 5).catch(() => null);
      const rules = fc ? packingRules(fc.days) : ['Documento de identidad, agua reutilizable y bloqueador solar.'];
      for (const label of rules) {
        await database.query('insert into rutea.packing_items (trip_id, label, category) values ($1, $2, $3)', [trip.id, label, 'clima']);
      }
    }
    if (googleCalendar?.configured) await googleCalendar.syncTrip(request.user.id, trip.id)
      .catch((error) => console.warn('[google-calendar] No se pudo sincronizar el itinerario:', error.code || error.name));
    return response.status(201).json({ trip: await loadTrip(trip.id, request.user.id) });
  });

  router.get('/:id', async (request, response) => {
    if (!uuid.test(request.params.id)) return response.status(400).json({ error: 'Viaje inválido.' });
    const trip = await loadTrip(request.params.id, request.user.id);
    if (!trip) return response.status(404).json({ error: 'Viaje no encontrado.' });
    if (googleCalendar?.configured) void googleCalendar.syncTrip(request.user.id, trip.id)
      .catch((error) => console.warn('[google-calendar] No se pudo actualizar el itinerario:', error.code || error.name));

    const coordStops = trip.stops.filter((s) => s.lat != null && s.lon != null);
    let route = null;
    if (coordStops.length >= 2) {
      const profile = trip.transport_mode === 'walk' ? 'foot-walking' : 'driving-car';
      route = await routing.calculateRoute(coordStops.map((s) => ({ lat: s.lat, lon: s.lon })), profile).catch(() => null);
    }
    const targetCanton = trip.canton_code || trip.stops.find((s) => s.place_canton)?.place_canton || null;
    const [forecast, airQuality, safety, rate, fuel] = await Promise.all([
      targetCanton ? weather.forCanton(targetCanton, 5).catch(() => null) : Promise.resolve(null),
      targetCanton && weather.airQualityForCanton ? weather.airQualityForCanton(targetCanton, 2).catch(() => null) : Promise.resolve(null),
      routing.getSafetyInfo().catch(() => null),
      exchange.get().catch(() => null),
      recope.getFuelPrices().catch(() => null),
    ]);

    return response.json({ trip, route, forecast, airQuality, safety, rate, fuel });
  });

  router.patch('/:id', async (request, response) => {
    if (!uuid.test(request.params.id)) return response.status(400).json({ error: 'Viaje inválido.' });
    const { travelModeActive } = request.body ?? {};
    if (typeof travelModeActive !== 'boolean') return response.status(400).json({ error: 'Estado inválido.' });
    const { rows: [updated] } = await database.query(
      'update rutea.trips set travel_mode_active = $1 where id = $2 and user_id = $3 returning id',
      [travelModeActive, request.params.id, request.user.id],
    );
    if (!updated) return response.status(404).json({ error: 'Viaje no encontrado.' });
    return response.json({ trip: await loadTrip(updated.id, request.user.id) });
  });

  router.delete('/:id', async (request, response) => {
    if (!uuid.test(request.params.id)) return response.status(400).json({ error: 'Viaje inválido.' });
    if (googleCalendar?.configured) await googleCalendar.removeTrip(request.user.id, request.params.id)
      .catch((error) => console.warn('[google-calendar] No se pudieron quitar las paradas eliminadas:', error.code || error.name));
    const { rowCount } = await database.query('delete from rutea.trips where id = $1 and user_id = $2', [request.params.id, request.user.id]);
    if (!rowCount) return response.status(404).json({ error: 'Viaje no encontrado.' });
    return response.json({ status: 'eliminado' });
  });

  router.post('/:id/stops', async (request, response) => {
    if (!uuid.test(request.params.id)) return response.status(400).json({ error: 'Viaje inválido.' });
    const { rows: [own] } = await database.query('select id from rutea.trips where id = $1 and user_id = $2', [request.params.id, request.user.id]);
    if (!own) return response.status(404).json({ error: 'Viaje no encontrado.' });
    const { placeSlug = null, customName = null, dayNumber = 1, plannedTime = '09:00', estimatedCostCrc = 0, costIsEstimate = true, notes = null } = request.body ?? {};
    if (typeof plannedTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(plannedTime)) {
      return response.status(400).json({ error: 'Indica una hora válida para la parada.' });
    }
    if ((!placeSlug && !customName) || !Number.isInteger(Number(dayNumber)) || Number(dayNumber) < 1) {
      return response.status(400).json({ error: 'Indica un lugar y día válido.' });
    }
    const { rows: [cnt] } = await database.query('select coalesce(max(stop_order), 0)::int as max_order from rutea.trip_stops where trip_id = $1', [own.id]);
    await database.query(
      `insert into rutea.trip_stops (trip_id, day_number, stop_order, place_slug, custom_name, planned_time, estimated_cost_crc, cost_is_estimate, notes)
       values ($1, $2, $3, $4, $5, $6::time, $7, $8, $9)`,
      [own.id, Number(dayNumber), cnt.max_order + 1, placeSlug || null, customName ? String(customName).slice(0, 120) : null, plannedTime, Number(estimatedCostCrc) || 0, Boolean(costIsEstimate), notes ? String(notes).slice(0, 300) : null],
    );
    if (googleCalendar?.configured) await googleCalendar.syncTrip(request.user.id, own.id)
      .catch((error) => console.warn('[google-calendar] No se pudo sincronizar la parada:', error.code || error.name));
    return response.status(201).json({ trip: await loadTrip(own.id, request.user.id) });
  });

  router.patch('/:id/stops/:stopId', async (request, response) => {
    if (!uuid.test(request.params.id) || !uuid.test(request.params.stopId)) return response.status(400).json({ error: 'Identificador inválido.' });
    const { visitedInTrip } = request.body ?? {};
    if (typeof visitedInTrip !== 'boolean') return response.status(400).json({ error: 'Estado inválido.' });
    const { rows: [stop] } = await database.query(
      `update rutea.trip_stops s set visited_in_trip = $1
       from rutea.trips t
       where s.id = $2 and s.trip_id = t.id and t.id = $3 and t.user_id = $4
       returning s.place_slug`,
      [visitedInTrip, request.params.stopId, request.params.id, request.user.id],
    );
    if (!stop) return response.status(404).json({ error: 'Parada no encontrada.' });
    if (visitedInTrip && stop.place_slug) {
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());
      await database.query(
        `insert into rutea.visits (user_id, place_slug, visited_on) values ($1, $2, $3)
         on conflict (user_id, place_slug, canton_code, province_slug, visited_on) do nothing`,
        [request.user.id, stop.place_slug, today],
      ).catch(() => {});
    }
    return response.json({ trip: await loadTrip(request.params.id, request.user.id) });
  });

  router.post('/:id/expenses', async (request, response) => {
    if (!uuid.test(request.params.id)) return response.status(400).json({ error: 'Viaje inválido.' });
    const { rows: [own] } = await database.query('select id from rutea.trips where id = $1 and user_id = $2', [request.params.id, request.user.id]);
    if (!own) return response.status(404).json({ error: 'Viaje no encontrado.' });
    const { description, category = 'other', amount, currency = 'CRC', isEstimate = false, paidBy = 'Yo', splitBetween = 1 } = request.body ?? {};
    if (typeof description !== 'string' || description.trim().length < 2 || description.length > 140
      || !['transport', 'fuel', 'food', 'lodging', 'tickets', 'other'].includes(category)
      || !Number.isFinite(Number(amount)) || Number(amount) <= 0
      || !['CRC', 'USD'].includes(currency)
      || !Number.isInteger(Number(splitBetween)) || Number(splitBetween) < 1 || Number(splitBetween) > 30) {
      return response.status(400).json({ error: 'Revisa los datos del gasto.' });
    }
    await database.query(
      `insert into rutea.trip_expenses (trip_id, user_id, description, category, amount, currency, is_estimate, paid_by, split_between)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [own.id, request.user.id, description.trim(), category, Number(amount), currency, Boolean(isEstimate), String(paidBy).slice(0, 60) || 'Yo', Number(splitBetween)],
    );
    return response.status(201).json({ trip: await loadTrip(own.id, request.user.id) });
  });

  router.delete('/:id/expenses/:expenseId', async (request, response) => {
    if (!uuid.test(request.params.id) || !uuid.test(request.params.expenseId)) return response.status(400).json({ error: 'Identificador inválido.' });
    const { rowCount } = await database.query(
      `delete from rutea.trip_expenses e using rutea.trips t
       where e.id = $1 and e.trip_id = t.id and t.id = $2 and t.user_id = $3`,
      [request.params.expenseId, request.params.id, request.user.id],
    );
    if (!rowCount) return response.status(404).json({ error: 'Gasto no encontrado.' });
    return response.json({ trip: await loadTrip(request.params.id, request.user.id) });
  });

  router.post('/:id/packing', async (request, response) => {
    if (!uuid.test(request.params.id)) return response.status(400).json({ error: 'Viaje inválido.' });
    const { rows: [own] } = await database.query('select id from rutea.trips where id = $1 and user_id = $2', [request.params.id, request.user.id]);
    if (!own) return response.status(404).json({ error: 'Viaje no encontrado.' });
    const { label, category = 'general' } = request.body ?? {};
    if (typeof label !== 'string' || !label.trim() || label.length > 120) return response.status(400).json({ error: 'Artículo inválido.' });
    await database.query('insert into rutea.packing_items (trip_id, label, category) values ($1, $2, $3)', [own.id, label.trim(), String(category).slice(0, 40)]);
    return response.status(201).json({ trip: await loadTrip(own.id, request.user.id) });
  });

  router.patch('/:id/packing/:itemId', async (request, response) => {
    if (!uuid.test(request.params.id) || !uuid.test(request.params.itemId)) return response.status(400).json({ error: 'Identificador inválido.' });
    const { packed } = request.body ?? {};
    if (typeof packed !== 'boolean') return response.status(400).json({ error: 'Estado inválido.' });
    const { rowCount } = await database.query(
      `update rutea.packing_items p set packed = $1 from rutea.trips t
       where p.id = $2 and p.trip_id = t.id and t.id = $3 and t.user_id = $4`,
      [packed, request.params.itemId, request.params.id, request.user.id],
    );
    if (!rowCount) return response.status(404).json({ error: 'Artículo no encontrado.' });
    return response.json({ trip: await loadTrip(request.params.id, request.user.id) });
  });

  return router;
}

module.exports = { createTripsRouter };
