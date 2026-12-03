const { distance, point } = require('@turf/turf');

function pointFor(value) {
  const lat = Number(value?.lat ?? value?.latitude);
  const lon = Number(value?.lon ?? value?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new TypeError('Cada punto requiere latitud y longitud válidas.');
  }
  return point([lon, lat]);
}

function distanceKm(origin, destination) {
  return Number(distance(pointFor(origin), pointFor(destination), { units: 'kilometers' }).toFixed(2));
}

function placesWithinRadius(origin, places, radiusKm) {
  if (!Number.isFinite(Number(radiusKm)) || Number(radiusKm) <= 0 || Number(radiusKm) > 500) {
    throw new RangeError('El radio debe ser mayor que 0 y no superar 500 km.');
  }
  return places.map((place) => ({ ...place, distanceKm: distanceKm(origin, place) }))
    .filter((place) => place.distanceKm <= Number(radiusKm))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

function optimizeNearestNeighbor(stops, start = null) {
  const remaining = [...stops];
  if (remaining.some((stop) => stop.lat == null || stop.lon == null)) {
    throw new TypeError('Todas las paradas deben tener coordenadas para optimizar el orden.');
  }
  if (!remaining.length) return { stops: [], straightLineKm: 0 };
  let current = start ? { lat: start.lat, lon: start.lon } : remaining.shift();
  const ordered = start ? [] : [current];
  let straightLineKm = 0;
  while (remaining.length) {
    let bestIndex = 0;
    let bestDistance = distanceKm(current, remaining[0]);
    for (let index = 1; index < remaining.length; index++) {
      const candidateDistance = distanceKm(current, remaining[index]);
      if (candidateDistance < bestDistance) {
        bestIndex = index;
        bestDistance = candidateDistance;
      }
    }
    const [next] = remaining.splice(bestIndex, 1);
    straightLineKm += bestDistance;
    ordered.push(next);
    current = next;
  }
  return { stops: ordered, straightLineKm: Number(straightLineKm.toFixed(2)) };
}

module.exports = { distanceKm, placesWithinRadius, optimizeNearestNeighbor };
