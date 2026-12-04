const REQUIRED_ENV = {
  hacienda: ['HACIENDA_TC_URL'],
  openMeteo: ['OPEN_METEO_URL'],
  openMeteoAirQuality: ['OPEN_METEO_AIR_URL'],
  recope: ['RECOPE_DATA_URL'],
  mcj: ['MCJ_DATA_URL'],
  bomberos: ['BOMBEROS_DATA_URL'],
  inaturalist: ['INATURALIST_API_URL'],
  gbif: ['GBIF_API_URL'],
  wikidata: ['WIKIDATA_API_URL'],
  overpass: ['OVERPASS_API_URL'],
  ebird: ['EBIRD_API_URL', 'EBIRD_API_KEY'],
  openRouteService: ['OPENROUTESERVICE_API_URL', 'OPENROUTESERVICE_API_KEY'],
  openTripMap: ['OPENTRIPMAP_API_URL', 'OPENTRIPMAP_API_KEY'],
  mapTiler: ['MAPTILER_API_URL', 'MAPTILER_API_KEY'],
  googlePlaces: ['GOOGLE_PLACES_API_KEY'],
  googleRoutes: ['GOOGLE_ROUTES_API_KEY'],
  ticketmaster: ['TICKETMASTER_API_KEY'],
  chepetownEvents: ['CHEPETOWN_EVENTS_API'],
  chepetownTribe: ['CHEPETOWN_TRIBE_API'],
  culturaCrEvents: ['CULTURACR_EVENTS_API'],
  flickr: ['FLICKR_API_URL', 'FLICKR_API_KEY'],
  brevoSmtp: ['BREVO_SMTP_USER', 'BREVO_SMTP_KEY', 'MAIL_FROM'],
  nagerDate: ['NAGER_DATE_API_URL'],
  nasaEonet: ['NASA_EONET_API_URL'],
  wikimedia: ['WIKIMEDIA_USER_AGENT', 'WIKIVOYAGE_API_URL', 'WIKIPEDIA_API_URL'],
  iucn: ['IUCN_API_TOKEN'],
  protectedPlanet: ['PROTECTED_PLANET_API_KEY'],
  xenoCanto: ['XENO_CANTO_API_KEY'],
  unsplash: ['UNSPLASH_ACCESS_KEY', 'UNSPLASH_API_URL'],
  pexels: ['PEXELS_API_KEY', 'PEXELS_API_URL'],
  googleOAuth: ['GOOGLE_OAUTH_ENABLED', 'GOOGLE_CLIENT_ID'],
  webPush: ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'],
};

function integrationStatus(name) {
  const required = REQUIRED_ENV[name] ?? [];
  const missing = required.filter((key) => !process.env[key]?.trim());
  if (name === 'googleOAuth' && process.env.GOOGLE_OAUTH_ENABLED !== 'true' && !missing.includes('GOOGLE_OAUTH_ENABLED')) missing.push('GOOGLE_OAUTH_ENABLED=true');
  return { configured: missing.length === 0, missing };
}

module.exports = { REQUIRED_ENV, integrationStatus };
