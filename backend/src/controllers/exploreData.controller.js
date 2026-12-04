function createExploreDataController(service) {
  return {
    holidays: async (req, res) => res.json(await service.holidays(req.query.year || new Date().getFullYear(), req.query.from, req.query.to)),
    naturalEvents: async (req, res) => res.json(await service.naturalEvents(req.query.days)),
    destinationGuide: async (req, res) => res.json(await service.destinationGuide(req.query.q)),
    nearbyServices: async (req, res) => res.json(await service.nearbyServices({ lat: Number(req.query.lat), lng: Number(req.query.lng), radius: Number(req.query.radius), types: String(req.query.types || '').split(',') })),
    sun: async (req, res) => res.json(service.sun({ lat: Number(req.query.lat), lng: Number(req.query.lng), date: req.query.date })),
    conservationStatus: async (req, res) => res.json(await service.conservationStatus(req.query.taxon)),
    protectedAreas: async (req, res) => res.json(await service.protectedAreas({ lat: req.query.lat, lng: req.query.lng, query: req.query.q || '' })),
    birdSounds: async (req, res) => res.json(await service.birdSounds(req.query.species, req.query.country)),
  };
}

module.exports = { createExploreDataController };
