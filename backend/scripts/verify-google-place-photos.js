#!/usr/bin/env node
// Verificación manual de Places API (New): cinco provincias, cinco consultas
// individuales y una URL de foto distinta por lugar. Nunca imprime la API key.
require('../src/config/loadEnv').loadEnv();

const places = [
  ['Teatro Nacional de Costa Rica', 'San José', 'culture'],
  ['Parque Nacional Volcán Poás', 'Alajuela', 'nature'],
  ['Basílica de Nuestra Señora de los Ángeles', 'Cartago', 'culture'],
  ['Parque Nacional Braulio Carrillo', 'Heredia', 'nature'],
  ['Playa Tamarindo', 'Guanacaste', 'nature'],
];
const fieldMask = 'places.id,places.displayName,places.formattedAddress,places.location,places.photos';

async function main() {
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!key) throw new Error('Falta GOOGLE_PLACES_API_KEY.');
  const urls = [];

  for (const [name, province, category] of places) {
    const query = `${name} ${province} Costa Rica ${category}`;
    const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': fieldMask,
      },
      body: JSON.stringify({ textQuery: query, languageCode: 'es', regionCode: 'CR', pageSize: 1 }),
    });
    const payload = await response.json().catch(() => ({}));
    const place = payload.places?.[0];
    const photo = place?.photos?.[0];
    const url = photo?.name
      ? `https://places.googleapis.com/v1/${photo.name}/media?maxWidthPx=800&maxHeightPx=500&key=<API_KEY>`
      : null;
    if (url) urls.push(url);
    console.log(JSON.stringify({
      name,
      province,
      query,
      status: response.status,
      googleStatus: payload.error?.status || null,
      error: payload.error?.message || null,
      placeId: place?.id || null,
      photoCount: place?.photos?.length || 0,
      url,
    }));
  }

  console.log(`RESUMEN: ${urls.length}/5 URLs de Google, ${new Set(urls).size} distintas`);
  if (urls.length < 5 || new Set(urls).size < 5) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
