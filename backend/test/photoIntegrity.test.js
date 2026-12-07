const {
  matchesPlacePhoto, uniquePhotoAssignments, isVerifiableSource,
} = require('../src/services/photoIntegrity');

describe('place photo verification', () => {
  const place = { name: 'Parque Nacional Manuel Antonio', latitude: 9.38, longitude: -84.14 };

  test('accepts a matching result within reasonable coordinate distance', () => {
    expect(matchesPlacePhoto(place, { name: 'Manuel Antonio National Park', location: { latitude: 9.381, longitude: -84.141 } }).matches).toBe(true);
  });

  test('rejects unrelated names and locations too far away', () => {
    expect(matchesPlacePhoto(place, { name: 'Parque Central', location: { latitude: 9.93, longitude: -84.08 } }).matches).toBe(false);
    expect(matchesPlacePhoto(place, { name: 'Parque Nacional Manuel Antonio', location: { latitude: 10, longitude: -84 } }).matches).toBe(false);
  });

  test('keeps one assignment per URL and retains the strongest place match', () => {
    const repaired = uniquePhotoAssignments([
      { slug: 'other', name: 'Otro destino', photo_url: 'https://commons.test/manuel-antonio.jpg' },
      { slug: 'manuel-antonio', name: 'Manuel Antonio National Park', photo_url: 'https://commons.test/manuel-antonio.jpg' },
    ]);
    expect(repaired.find(({ slug }) => slug === 'manuel-antonio').keep).toBe(true);
    expect(repaired.find(({ slug }) => slug === 'other').keep).toBe(false);
  });

  test('only accepts place-bound photo sources, never stock photography', () => {
    expect(isVerifiableSource('Wikimedia Commons')).toBe(true);
    expect(isVerifiableSource('Unsplash')).toBe(false);
    expect(isVerifiableSource('Pexels')).toBe(false);
  });
});
