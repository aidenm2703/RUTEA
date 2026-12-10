// Prueba en vivo: 7 lugares reales de las 7 provincias, cadena pública individual por lugar.
require('../src/config/loadEnv').loadEnv();
const { createGeoExploreService } = require('../src/services/geoExploreService');

const places = [
  { id: 'teatro-nacional', name: 'Teatro Nacional de Costa Rica', province: 'San José', category: 'culture', latitude: 9.9334, longitude: -84.0770 },
  { id: 'volcan-poas', name: 'Parque Nacional Volcán Poás', province: 'Alajuela', category: 'nature', latitude: 10.1978, longitude: -84.2306 },
  { id: 'basilica-angeles', name: 'Basílica de Nuestra Señora de los Ángeles', province: 'Cartago', category: 'culture', latitude: 9.8641, longitude: -83.9123 },
  { id: 'braulio-carrillo', name: 'Parque Nacional Braulio Carrillo', province: 'Heredia', category: 'nature', latitude: 10.1600, longitude: -83.9500 },
  { id: 'playa-tamarindo', name: 'Playa Tamarindo', province: 'Guanacaste', category: 'nature', latitude: 10.2993, longitude: -85.8371 },
  { id: 'reserva-monteverde', name: 'Reserva Biológica Bosque Nuboso Monteverde', province: 'Puntarenas', category: 'nature', latitude: 10.3009, longitude: -84.7953 },
  { id: 'cahuita', name: 'Parque Nacional Cahuita', province: 'Limón', category: 'nature', latitude: 9.7400, longitude: -82.8170 },
];

(async () => {
  const geo = createGeoExploreService(null);
  const urls = [];
  for (const place of places) {
    const res = await geo.resolvePlacePhoto(place);
    const url = res.photo?.url || null;
    urls.push(url);
    console.log(JSON.stringify({
      id: place.id,
      provincia: place.province,
      fuente: res.photo?.source || 'placeholder',
      fotos: res.photos.length,
      url,
      google_place_id: res.photo?.googlePlaceId || null,
      consultas: res.diagnostics.map((d) => `${d.source}:${d.photos}${d.error ? ` (${d.error})` : ''}`),
    }));
  }
  const real = urls.filter(Boolean);
  console.log(`RESUMEN: ${real.length}/${places.length} con foto, ${new Set(real).size} URLs distintas`);
  if (new Set(real).size < 5) process.exitCode = 2;
})();
