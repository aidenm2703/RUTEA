const IGNORE = new Set(['parque', 'park', 'national', 'nacional', 'monumento', 'monument', 'reserva', 'reserve', 'biologica', 'biological', 'refugio', 'refuge', 'sitio', 'museo', 'museum', 'jardin', 'garden', 'botanico', 'botanical', 'de', 'del', 'la', 'el', 'las', 'los', 'costa', 'rica']);

function normalizePhotoText(value = '') {
  return String(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function placeNameTokens(value) {
  return normalizePhotoText(value).split(' ').filter((token) => token.length > 2 && !IGNORE.has(token));
}

function nameSimilarity(expected, candidate) {
  const a = new Set(placeNameTokens(expected));
  const b = new Set(placeNameTokens(candidate));
  if (!a.size || !b.size) return 0;
  const intersection = [...a].filter((token) => b.has(token)).length;
  return intersection / Math.max(a.size, b.size);
}

function distanceKm(first, second) {
  const lat1 = Number(first?.latitude ?? first?.lat);
  const lon1 = Number(first?.longitude ?? first?.lng ?? first?.lon);
  const lat2 = Number(second?.latitude ?? second?.lat);
  const lon2 = Number(second?.longitude ?? second?.lng ?? second?.lon);
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null;
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function matchesPlacePhoto(place, candidate, { minNameSimilarity = 0.6, maxDistanceKm = 10 } = {}) {
  const similarity = nameSimilarity(place?.name, candidate?.name ?? candidate?.title ?? candidate?.displayName?.text);
  const distance = distanceKm(place, candidate?.location ?? candidate);
  return { matches: similarity >= minNameSimilarity && (distance === null || distance <= maxDistanceKm), similarity, distanceKm: distance };
}

function uniquePhotoAssignments(assignments) {
  const byUrl = new Map();
  for (const item of assignments) {
    if (!item?.photo_url) continue;
    const current = byUrl.get(item.photo_url);
    const itemScore = nameSimilarity(item.name, item.photo_title || item.photo_url);
    const currentScore = current ? nameSimilarity(current.name, current.photo_title || current.photo_url) : -1;
    if (!current || itemScore > currentScore) byUrl.set(item.photo_url, item);
  }
  const keep = new Set([...byUrl.values()].map(({ slug }) => slug));
  return assignments.map((item) => ({ ...item, keep: !item.photo_url || keep.has(item.slug) }));
}

function isVerifiableSource(source) {
  return ['catalog', 'google places', 'wikimedia commons', 'wikidata', 'community', 'comunidad'].includes(normalizePhotoText(source));
}

module.exports = { normalizePhotoText, nameSimilarity, distanceKm, matchesPlacePhoto, uniquePhotoAssignments, isVerifiableSource };
