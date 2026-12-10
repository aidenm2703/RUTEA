const { Router } = require('express');
const { getPassport, addVisit } = require('../repositories/passport.repository');
const { SUPPORTED_LANGS, normalizeLang } = require('../services/translationService');
const {
  getAccountVisibility,
  postVisibilityForAccount,
  syncUserPostsVisibility,
} = require('../services/notificationsService');

function isSlug(value) {
  return typeof value === 'string' && /^[a-z0-9-]{1,100}$/.test(value);
}

function isCanton(value) {
  return Number.isInteger(value) && value >= 101 && value <= 799;
}

function isVisitDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date());
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value
    && value >= '1900-01-01' && value <= today;
}

function isBeachPlace(place) {
  const text = `${place.name ?? ''} ${place.subtype ?? ''} ${place.visit_notes ?? ''}`
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /\b(playa|bahia|costa|marino|surf|snorkel|isla|litoral)\b/.test(text);
}

function isSafeProfileImage(value, maxChars = 550000) {
  if (value === null || value === '') return true;
  if (typeof value !== 'string' || value.length > maxChars) return false;
  if (/^\/media\/[a-z0-9._/-]+$/i.test(value)) return true;
  if (/^https:\/\/\S{8,1000}$/i.test(value)) return true;
  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{20,}$/.test(value)) return true;
  return false;
}

function createPassportRouter(database, authenticate) {
  const router = Router();
  router.use(authenticate);
  router.get('/profile', (request, response) => response.json(request.user));
  router.patch('/profile', async (request, response) => {
    const body = request.body ?? {};
    const hasDisplayName = Object.hasOwn(body, 'displayName');
    const cleanName = hasDisplayName && typeof body.displayName === 'string' ? body.displayName.trim() : null;
    if (hasDisplayName && (!cleanName || cleanName.length < 2 || cleanName.length > 80)) {
      return response.status(400).json({ error: 'El nombre de explorador debe tener entre 2 y 80 caracteres' });
    }
    const hasProvince = Object.hasOwn(body, 'homeProvinceSlug');
    const homeProvinceSlug = hasProvince ? body.homeProvinceSlug : (request.user.home_province_slug ?? null);
    const homeCantonCode = hasProvince
      ? (body.homeCantonCode ?? null)
      : (Object.hasOwn(body, 'homeCantonCode') ? body.homeCantonCode : (request.user.home_canton_code ?? null));
    if (!(isSlug(homeProvinceSlug) || homeProvinceSlug === null)
      || !(homeCantonCode === null || (isSlug(homeProvinceSlug) && isCanton(homeCantonCode)))) {
      return response.status(400).json({ error: 'Indica una provincia y, opcionalmente, su cantón' });
    }

    const hasAvatar = Object.hasOwn(body, 'avatarUrl');
    const nextAvatar = hasAvatar ? (body.avatarUrl || null) : (request.user.avatar_url ?? null);
    if (hasAvatar && !isSafeProfileImage(body.avatarUrl, 360000)) {
      return response.status(400).json({ error: 'Imagen de avatar inválida o demasiado pesada.' });
    }

    const hasBanner = Object.hasOwn(body, 'bannerUrl');
    const nextBanner = hasBanner ? (body.bannerUrl || null) : (request.user.banner_url ?? null);
    if (hasBanner && !isSafeProfileImage(body.bannerUrl, 550000)) {
      return response.status(400).json({ error: 'Imagen de banner inválida o demasiado pesada.' });
    }

    const hasBannerCaption = Object.hasOwn(body, 'bannerCaption');
    const nextBannerCaption = hasBannerCaption
      ? (body.bannerCaption ? String(body.bannerCaption).trim().slice(0, 120) : null)
      : (request.user.banner_caption ?? null);

    const hasBio = Object.hasOwn(body, 'bio');
    const nextBio = hasBio
      ? (body.bio ? String(body.bio).trim().slice(0, 400) : null)
      : (request.user.bio ?? null);

    try {
      const { rows: [profile] } = await database.query(`
        update rutea.users
        set home_province_slug = $2,
            home_canton_code = $3,
            display_name = coalesce($4, display_name),
            avatar_url = $5,
            banner_url = $6,
            banner_caption = $7,
            bio = $8
        where id = $1
        returning id, display_name, role, home_province_slug, home_canton_code, avatar_url, banner_url, banner_caption, bio
      `, [
        request.user.id,
        homeProvinceSlug,
        homeCantonCode,
        cleanName,
        nextAvatar,
        nextBanner,
        nextBannerCaption,
        nextBio,
      ]);
      return response.json(profile);
    } catch (error) {
      if (error.code === '23503') return response.status(400).json({ error: 'Provincia o cantón inválido' });
      throw error;
    }
  });
  router.get('/passport', async (request, response) => {
    response.json(await getPassport(database, request.user.id));
  });
  router.post('/passport/visits', async (request, response) => {
    const { placeSlug = null, cantonCode = null, provinceSlug = null, visitedOn, proofPhoto = null } = request.body ?? {};
    const targets = [placeSlug, cantonCode, provinceSlug].filter((value) => value !== null);
    if (targets.length !== 1 || !isVisitDate(visitedOn)
      || (placeSlug !== null && !isSlug(placeSlug))
      || (cantonCode !== null && !isCanton(cantonCode))
      || (provinceSlug !== null && !isSlug(provinceSlug))) {
      return response.status(400).json({ error: 'Indica un lugar, cantón o provincia y una fecha válida' });
    }
    if (proofPhoto && (placeSlug === null || typeof proofPhoto !== 'object'
      || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{20,550000}$/.test(proofPhoto.imageUrl ?? '')
      || typeof proofPhoto.caption !== 'string' || proofPhoto.caption.trim().length < 3 || proofPhoto.caption.length > 240
      || !['private', 'friends', 'public'].includes(proofPhoto.visibility))) {
      return response.status(400).json({ error: 'La foto debe ser JPG, PNG o WebP y solo se adjunta a una visita de lugar.' });
    }
    try {
      const created = await addVisit(database, request.user.id, { placeSlug, cantonCode, provinceSlug, visitedOn });
      let photo = null;
      if (proofPhoto) {
        const accountVisibility = await getAccountVisibility(database, request.user.id);
        const enforcedVisibility = postVisibilityForAccount(accountVisibility);
        const { rows: [savedPhoto] } = await database.query(`
          insert into rutea.community_photos (user_id, place_slug, caption, image_url, visibility, status, visited_on)
          select $1, slug, $3, $4, $5, 'aprobada', $6::date from rutea.places where slug = $2
          returning id, visibility, status, visited_on
        `, [request.user.id, placeSlug, proofPhoto.caption.trim(), proofPhoto.imageUrl, enforcedVisibility, visitedOn]);
        photo = savedPhoto ?? null;
      }
      return response.status(created ? 201 : 200).json({ ...(await getPassport(database, request.user.id)), proofPhoto: photo });
    } catch (error) {
      if (error.code === '23503') return response.status(400).json({ error: 'Destino inválido' });
      throw error;
    }
  });

  router.get('/preferences', async (request, response) => {
    const { rows: [prefs] } = await database.query(
      'select * from rutea.user_preferences where user_id = $1',
      [request.user.id],
    ).catch(() => ({ rows: [] }));
    return response.json({
      preferences: prefs ?? {
        interests: [],
        dietary_prefs: [],
        accessibility_needs: [],
        travel_style: 'balanced',
        allow_personalization: true,
        passport_visibility: 'private',
        sound_enabled: true,
        language: 'es',
      },
    });
  });

  router.put('/preferences', async (request, response) => {
    const {
      interests = [],
      dietaryPrefs = [],
      accessibilityNeeds = [],
      travelStyle = 'balanced',
      allowPersonalization = true,
      passportVisibility = 'private',
      soundEnabled = true,
      language,
    } = request.body ?? {};
    const cleanLanguage = language === undefined ? null : normalizeLang(language);
    if (language !== undefined && !cleanLanguage) {
      return response.status(400).json({ error: 'Idioma inválido.' });
    }
    if (!['relaxed', 'balanced', 'active', 'family', 'accessible'].includes(travelStyle)
      || !['private', 'friends', 'public'].includes(passportVisibility)
      || typeof allowPersonalization !== 'boolean' || typeof soundEnabled !== 'boolean') {
      return response.status(400).json({ error: 'Preferencias o nivel de privacidad inválido.' });
    }
    const cleanArr = (arr, allowed) => (Array.isArray(arr) ? arr.filter((v) => allowed.includes(v)).slice(0, 8) : []);
    const cleanInterests = cleanArr(interests, ['nature', 'culture', 'restaurant', 'lodging', 'biodiversity', 'gastronomy', 'rural', 'free']);
    const cleanDiet = cleanArr(dietaryPrefs, ['fully_vegan', 'vegan_options', 'vegetarian', 'pet_friendly']);
    const cleanAccess = cleanArr(accessibilityNeeds, ['ramp', 'wheelchair', 'accessible_toilet', 'elevator', 'braille']);

    const { rows: [saved] } = await database.query(
      `insert into rutea.user_preferences (user_id, interests, dietary_prefs, accessibility_needs, travel_style, allow_personalization, passport_visibility, sound_enabled, language, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, coalesce($9, 'es'), now())
       on conflict (user_id) do update set
         interests = excluded.interests,
         dietary_prefs = excluded.dietary_prefs,
         accessibility_needs = excluded.accessibility_needs,
         travel_style = excluded.travel_style,
         allow_personalization = excluded.allow_personalization,
         passport_visibility = excluded.passport_visibility,
         sound_enabled = excluded.sound_enabled,
         language = coalesce($9, rutea.user_preferences.language),
         updated_at = now()
       returning *`,
      [request.user.id, cleanInterests, cleanDiet, cleanAccess, travelStyle, allowPersonalization, passportVisibility, soundEnabled, cleanLanguage],
    );
    await syncUserPostsVisibility(database, request.user.id, passportVisibility);
    return response.json({ preferences: saved });
  });

  router.patch('/preferences/language', async (request, response) => {
    const lang = normalizeLang(request.body?.language);
    if (!lang || !SUPPORTED_LANGS.includes(lang)) {
      return response.status(400).json({ error: 'Idioma no soportado.' });
    }
    const { rows: [saved] } = await database.query(
      `insert into rutea.user_preferences (user_id, language, updated_at)
       values ($1, $2, now())
       on conflict (user_id) do update set
         language = excluded.language,
         updated_at = now()
       returning user_id, language`,
      [request.user.id, lang],
    );
    return response.json({ language: saved.language });
  });

  router.get('/recommendations', async (request, response) => {
    const { rows: [prefs] } = await database.query(
      'select * from rutea.user_preferences where user_id = $1',
      [request.user.id],
    ).catch(() => ({ rows: [] }));
    if (prefs && prefs.allow_personalization === false) {
      return response.json({ enabled: false, places: [], message: 'Personalización desactivada por privacidad.' });
    }
    const [{ rows: visits }, { rows: favs }, { rows: candidates }] = await Promise.all([
      database.query(`select v.place_slug, v.province_slug, p.name, p.subtype, p.visit_notes
        from rutea.visits v left join rutea.places p on p.slug = v.place_slug
        where v.user_id = $1 and v.place_slug is not null`, [request.user.id]),
      database.query('select place_slug from rutea.favorites where user_id = $1', [request.user.id]),
      database.query(`
        select p.slug, p.name, p.province_slug, p.canton_code, p.category, p.subtype, p.visit_notes,
          p.accessibility_features, p.vegan_menu, p.vegetarian_options, p.services, p.evidence_kind
        from rutea.places p
        where p.evidence_kind = 'editorial'
        order by p.reviewed_on desc limit 120
      `),
    ]);

    const visitedSet = new Set(visits.map((v) => v.place_slug));
    const visitedBeachCount = visits.filter(isBeachPlace).length;
    const favSet = new Set(favs.map((f) => f.place_slug));
    const interests = prefs?.interests ?? [];
    const accessNeeds = prefs?.accessibility_needs ?? [];
    const dietary = prefs?.dietary_prefs ?? [];

    const scored = candidates
      .filter((p) => !visitedSet.has(p.slug))
      .map((p) => {
        let score = 1;
        const reasons = [];
        const beach = isBeachPlace(p);
        if (visitedBeachCount >= 2 && beach) {
          score += 6;
          reasons.push('Has visitado varias playas; prueba una distinta que aún no conoces.');
        }
        if (interests.includes(p.category)) {
          score += 3;
          reasons.push('Coincide con tus categorías favoritas');
        }
        if (interests.includes('free') && p.services?.includes('free')) {
          score += 2;
          reasons.push('Entrada gratuita');
        }
        if (accessNeeds.some((a) => p.accessibility_features?.includes(a))) {
          score += 4;
          reasons.push('Accesibilidad documentada acorde a tu preferencia');
        }
        if (dietary.includes('fully_vegan') && p.vegan_menu === 'fully_vegan') {
          score += 3;
          reasons.push('Menú 100 % vegano');
        } else if (dietary.includes('vegetarian') && p.vegetarian_options) {
          score += 2;
          reasons.push('Opciones vegetarianas');
        }
        if (dietary.includes('pet_friendly') && p.services?.some((s) => ['pet_friendly', 'dogs'].includes(s))) {
          score += 2;
          reasons.push('Admite mascotas');
        }
        if (request.user.home_province_slug && p.province_slug !== request.user.home_province_slug) {
          score += 1;
        }
        if (favSet.size > 0 && !reasons.length) {
          reasons.push('Sugerencia curada por RUTEA fuera de tus lugares ya visitados');
        }
        return { ...p, score, reasons: reasons.length ? reasons : ['Catálogo editorial verificado de Costa Rica'] };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((place) => ({
        ...place,
        staySearchUrl: isBeachPlace(place)
          ? `https://www.airbnb.com/s/homes?query=${encodeURIComponent(`${place.name}, Costa Rica`)}`
          : null,
      }));

    return response.json({ enabled: true, places: scored });
  });

  return router;
}

module.exports = { createPassportRouter };
