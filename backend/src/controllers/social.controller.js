const model = require('../models/social.model');
const { getPassport } = require('../repositories/passport.repository');
const { httpError } = require('../utils/httpError');
const {
  createNotification,
  getAccountVisibility,
  postVisibilityForAccount,
} = require('../services/notificationsService');

const currentDateCR = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());

function createSocialController(database, routing) {
  async function buildYearReview(ownerId, viewerId, year, preview = false) {
    if (ownerId !== viewerId && !await model.isYearReviewSharedWithFriends(database, ownerId, viewerId, year)) {
      throw httpError(404, 'El resumen no está compartido contigo.');
    }
    const [passportVisits, photos, reviews, passport] = await Promise.all([
      model.getYearVisits(database, ownerId, year),
      model.getYearPhotos(database, ownerId, year, viewerId),
      model.getYearReviews(database, ownerId, year),
      getPassport(database, ownerId),
    ]);

    // Combinar visitas del pasaporte + postales publicadas + reseñas del usuario (sin duplicar mismo lugar/fecha)
    const seenActivity = new Set();
    const visits = [];
    const pushActivity = (entry, source) => {
      const dateStr = String(entry.visited_on || '').slice(0, 10);
      const key = `${entry.place_slug || entry.place_name || ''}|${dateStr}`;
      if (entry.place_slug && seenActivity.has(key)) return;
      if (entry.place_slug) seenActivity.add(key);
      visits.push({
        id: `${source}-${entry.id}`,
        place_slug: entry.place_slug || null,
        place_name: entry.place_name || 'Destino registrado',
        visited_on: dateStr,
        province_slug: entry.province_slug || null,
        canton_code: entry.canton_code || null,
        lat: entry.lat ?? null,
        lon: entry.lon ?? null,
        category: entry.category || null,
        source,
      });
    };

    passportVisits.forEach((v) => pushActivity(v, 'visit'));
    photos.forEach((ph) => pushActivity(ph, 'photo'));
    reviews.forEach((rev) => pushActivity(rev, 'review'));
    visits.sort((a, b) => String(a.visited_on).localeCompare(String(b.visited_on)));

    let estimatedKm = 0;
    const geoVisits = visits.filter((visit) => visit.lat != null && visit.lon != null);
    for (let index = 1; index < geoVisits.length; index++) {
      const route = await routing.calculateRoute([
        { lat: geoVisits[index - 1].lat, lon: geoVisits[index - 1].lon },
        { lat: geoVisits[index].lat, lon: geoVisits[index].lon },
      ]).catch(() => null);
      if (route) estimatedKm += route.distanceKm;
    }
    const today = currentDateCR();
    const availableDate = `${year}-12-01`;
    const available = today >= availableDate;
    return {
      year,
      available,
      availableOn: availableDate,
      preview: !available && preview,
      stats: {
        places: new Set(visits.map(({ place_slug }) => place_slug).filter(Boolean)).size,
        visits: visits.length,
        provinces: new Set(visits.map(({ province_slug }) => province_slug).filter(Boolean)).size,
        cantons: new Set(visits.map(({ canton_code }) => canton_code).filter(Boolean)).size,
        estimatedKm: Number(estimatedKm.toFixed(1)),
      },
      visits,
      stamps: passport.earnedStamps.filter((stamp) => stamp.earned && (!stamp.date || stamp.date.startsWith(String(year)))),
      photos,
      shareVisibility: ownerId === viewerId ? await model.getYearReviewShare(database, ownerId, year) : 'friends',
      message: available || preview ? null : 'El resumen oficial se habilita el 1 de diciembre. Puedes abrir una vista previa.',
    };
  }

  return {
    friends: async (request, response) => {
      const q = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 80) : '';
      if (q && q.length < 2) throw httpError(400, 'Escribe al menos dos caracteres para buscar viajeros.');
      const friendCode = await model.getFriendCode(database, request.user.id);
      if (q) return response.json({ friendCode, results: await model.findTravelers(database, request.user.id, q) });
      return response.json({ friendCode, ...await model.listFriendships(database, request.user.id) });
    },
    requestFriend: async (request, response) => {
      const friendship = await model.requestFriendship(database, request.user.id, request.params.friendId);
      if (!friendship) throw httpError(409, 'No se pudo enviar la solicitud; puede existir ya o el viajero no está disponible.');
      await createNotification(database, {
        userId: request.params.friendId,
        actorId: request.user.id,
        category: 'interaccion',
        type: 'friend_request',
        title: `${request.user.display_name} te envió una solicitud de amistad`,
        body: 'Abrí Comunidad o su perfil para aceptarla y compartir bitácoras.',
        targetType: 'user_profile',
        targetId: request.user.id,
      });
      return response.status(friendship.status === 'accepted' ? 200 : 201).json({ friendship });
    },
    acceptFriend: async (request, response) => {
      const friendship = await model.acceptFriendship(database, request.user.id, request.params.friendId);
      if (!friendship) throw httpError(404, 'No existe una solicitud pendiente de esa persona.');
      await createNotification(database, {
        userId: request.params.friendId,
        actorId: request.user.id,
        category: 'interaccion',
        type: 'friend_accepted',
        title: `${request.user.display_name} aceptó tu solicitud de amistad`,
        body: 'Ahora pueden ver sus publicaciones y compartir su círculo viajero en RUTEA.',
        targetType: 'user_profile',
        targetId: request.user.id,
      });
      return response.json({ friendship });
    },
    yearReview: async (request, response) => {
      const year = Number(request.query.year);
      if (!Number.isInteger(year) || year < 2000 || year > Number(currentDateCR().slice(0, 4)) + 1) {
        throw httpError(400, 'Indica un año válido con formato YYYY.');
      }
      const preview = request.query.preview === 'true';
      return response.json(await buildYearReview(request.user.id, request.user.id, year, preview));
    },
    friendYearReview: async (request, response) => {
      const year = Number(request.query.year);
      if (!Number.isInteger(year) || year < 2000 || year > Number(currentDateCR().slice(0, 4)) + 1) {
        throw httpError(400, 'Indica un año válido con formato YYYY.');
      }
      return response.json(await buildYearReview(request.params.friendId, request.user.id, year));
    },
    shareYearReview: async (request, response) => {
      const year = Number(request.body?.year);
      const visibility = request.body?.visibility;
      if (!Number.isInteger(year) || year < 2000 || year > 2200 || !['private', 'friends'].includes(visibility)) {
        throw httpError(400, 'Indica un año y privacidad privada o solo amigos.');
      }
      return response.json({ share: await model.setYearReviewShare(database, request.user.id, year, visibility) });
    },
    updatePhotoVisibility: async (request, response) => {
      const visibility = request.body?.visibility;
      if (!['private', 'friends', 'public'].includes(visibility)) throw httpError(400, 'Privacidad de foto inválida.');
      const accountVisibility = await getAccountVisibility(database, request.user.id);
      const enforced = postVisibilityForAccount(accountVisibility);
      if ((accountVisibility !== 'public' && visibility === 'public') || (accountVisibility === 'public' && visibility !== 'public')) {
        throw httpError(403, accountVisibility === 'public'
          ? 'Tu cuenta es pública: las publicaciones deben ser públicas.'
          : 'Tu cuenta es privada: las publicaciones deben ser privadas.');
      }
      const photo = await model.updatePhotoVisibility(database, request.user.id, request.params.photoId, enforced);
      if (!photo) throw httpError(404, 'No se encontró una foto propia con ese identificador.');
      return response.json({ photo });
    },
  };
}

module.exports = { createSocialController };
