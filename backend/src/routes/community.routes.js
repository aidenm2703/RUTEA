const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { agents, generate } = require('../services/agents');
const { minimizeSensitiveText } = require('../services/agents/privacy');
const { privacyScanner } = require('../middlewares/privacyScanner');
const { moderateAdultContent } = require('../services/nsfwModerationService');
const {
  registerRealtimeClient,
  broadcastRealtimeEvent,
  getAccountVisibility,
  postVisibilityForAccount,
  createNotification,
  ensurePlatformNotifications,
} = require('../services/notificationsService');

const moderationAgent = agents.find(({ id }) => id === 'moderacion');
const staff = new Set(['admin', 'moderator']);
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function isSafeImage(url) {
  if (typeof url !== 'string') return false;
  if (/^https:\/\/\S{8,1000}$/i.test(url)) return true;
  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{20,550000}$/.test(url)) return true;
  return false;
}

function createCommunityRouter(database, gemini) {
  const router = Router();
  const writing = rateLimit({ windowMs: 60000, limit: 12, message: { error: 'Espera un momento antes de publicar de nuevo.' } });

  function moderate(request, response, next) {
    if (!staff.has(request.user.role)) return response.status(403).json({ error: 'Se requiere un rol de moderación.' });
    return next();
  }

  // Real-time Server-Sent Events stream (likes, new posts, notifications)
  router.get('/stream', (request, response) => {
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    response.write(`event: connected\ndata: ${JSON.stringify({ ok: true, userId: request.user.id })}\n\n`);
    const unregister = registerRealtimeClient(request.user.id, response);
    const heartbeat = setInterval(() => {
      try { response.write(': keepalive\n\n'); } catch { /* ignore */ }
    }, 25000);
    request.on('close', () => {
      clearInterval(heartbeat);
      unregister();
    });
  });

  // Shared thematic routes (all public routes + own + accepted friends)
  router.get('/routes', async (request, response) => {
    const { theme, province } = request.query;
    const { rows } = await database.query(`
      select r.id, r.user_id as author_id, r.title, r.province_slug, r.theme, r.duration_days, r.summary,
        coalesce(r.visibility, 'public') as visibility, r.status, r.created_at,
        u.display_name as author_name, u.avatar_url as author_avatar,
        (select count(*)::int from rutea.community_likes cl where cl.post_type = 'route' and cl.post_id = r.id) as like_count,
        exists (select 1 from rutea.community_likes cl where cl.post_type = 'route' and cl.post_id = r.id and cl.user_id = $1) as liked_by_me,
        coalesce((
          select jsonb_agg(jsonb_build_object('stop_order', s.stop_order, 'place_slug', s.place_slug, 'place_name', p.name, 'note', s.note) order by s.stop_order)
          from rutea.shared_route_stops s join rutea.places p on p.slug = s.place_slug where s.route_id = r.id
        ), '[]'::jsonb) as stops
      from rutea.shared_routes r
      join rutea.users u on u.id = r.user_id
      where (
          r.user_id = $1
          or (r.status = 'aprobada' and coalesce(r.visibility, 'public') = 'public')
          or (r.status = 'aprobada' and coalesce(r.visibility, 'public') = 'friends' and exists (
            select 1 from rutea.friendships f where f.status = 'accepted'
              and ((f.user_id = r.user_id and f.friend_id = $1) or (f.user_id = $1 and f.friend_id = r.user_id))
          ))
        )
        and ($2::text is null or r.theme = $2)
        and ($3::text is null or r.province_slug = $3)
      order by r.created_at desc limit 80
    `, [request.user.id, theme || null, province || null]);
    return response.json({ routes: rows });
  });

  router.post('/routes', privacyScanner, writing, async (request, response) => {
    const { title, provinceSlug = null, theme = 'general', durationDays = 1, summary, stops = [], visibility: requestedVisibility } = request.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 3 || title.length > 120
      || !['gastronomy', 'nature', 'culture', 'accessible', 'rural', 'free', 'general'].includes(theme)
      || !Number.isInteger(Number(durationDays)) || Number(durationDays) < 1 || Number(durationDays) > 15
      || typeof summary !== 'string' || summary.trim().length < 10 || summary.length > 1000
      || !Array.isArray(stops) || stops.length < 1 || stops.length > 12) {
      return response.status(400).json({ error: 'Revisa título, tema, duración, resumen y al menos una parada.' });
    }

    const accountVisibility = await getAccountVisibility(database, request.user.id);
    const enforcedVisibility = postVisibilityForAccount(accountVisibility);
    if (requestedVisibility) {
      if (accountVisibility !== 'public' && requestedVisibility === 'public') {
        return response.status(403).json({ error: 'Tu perfil es privado: no puedes hacer publicaciones públicas. Cambia tu cuenta a pública en Ajustes.' });
      }
      if (accountVisibility === 'public' && requestedVisibility !== 'public') {
        return response.status(403).json({ error: 'Tu perfil es público: no puedes hacer publicaciones privadas. Cambia tu cuenta a privada en Ajustes.' });
      }
    }

    const adultCheck = await moderateAdultContent({ text: `${title} ${summary}`, gemini });
    if (!adultCheck.allowed) {
      return response.status(400).json({ error: adultCheck.reason, blockedByAi: true });
    }

    let moderationNote = null;
    if (gemini?.key || process.env.GEMINI_API_KEY) {
      try {
        moderationNote = (await generate(gemini, moderationAgent,
          'Revisa esta ruta compartida en busca de spam, publicidad encubierta o datos personales.',
          { title: minimizeSensitiveText(title.trim()), summary: minimizeSensitiveText(summary.trim()) }, database)).slice(0, 1500);
      } catch {
        moderationNote = null;
      }
    }

    const { rows: [route] } = await database.query(
      `insert into rutea.shared_routes (user_id, title, province_slug, theme, duration_days, summary, visibility, status, moderation_note)
       values ($1, $2, $3, $4, $5, $6, $7, 'pendiente', $8) returning *`,
      [request.user.id, title.trim(), provinceSlug || null, theme, Number(durationDays), summary.trim(), enforcedVisibility, moderationNote],
    );
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      if (!s?.placeSlug) continue;
      await database.query(
        `insert into rutea.shared_route_stops (route_id, stop_order, place_slug, note)
         select $1, $2, slug, $3 from rutea.places where slug = $4 on conflict do nothing`,
        [route.id, i + 1, s.note ? String(s.note).slice(0, 200) : null, String(s.placeSlug)],
      );
    }
    broadcastRealtimeEvent('feed_updated', { reason: 'route_created', postId: route.id, visibility: enforcedVisibility });
    return response.status(201).json({ status: 'pendiente', routeId: route.id, visibility: enforcedVisibility });
  });

  // Community photos (ALL public photos + own + accepted friends)
  router.get('/photos', async (request, response) => {
    const { placeSlug } = request.query;
    const { rows } = await database.query(`
      select ph.id, ph.user_id as author_id, ph.place_slug, p.name as place_name, ph.caption, ph.image_url, ph.visibility, ph.status, ph.created_at,
        u.display_name as author_name, u.avatar_url as author_avatar, (ph.user_id = $1) as is_owner,
        (select count(*)::int from rutea.community_likes cl where cl.post_type = 'photo' and cl.post_id = ph.id) as like_count,
        exists (select 1 from rutea.community_likes cl where cl.post_type = 'photo' and cl.post_id = ph.id and cl.user_id = $1) as liked_by_me
      from rutea.community_photos ph
      join rutea.places p on p.slug = ph.place_slug
      join rutea.users u on u.id = ph.user_id
      where (ph.user_id = $1
        or (ph.status = 'aprobada' and ph.visibility = 'public')
        or (ph.status = 'aprobada' and ph.visibility = 'friends' and exists (
          select 1 from rutea.friendships f where f.status = 'accepted'
            and ((f.user_id = ph.user_id and f.friend_id = $1) or (f.user_id = $1 and f.friend_id = ph.user_id))
        )))
        and ($2::text is null or ph.place_slug = $2)
      order by ph.created_at desc limit 80
    `, [request.user.id, placeSlug || null]);
    return response.json({ photos: rows });
  });

  router.post('/photos', writing, async (request, response) => {
    const { placeSlug, caption, imageUrl, visibility: requestedVisibility, visitedOn = null } = request.body ?? {};
    if (!placeSlug || !/^[a-z0-9-]{1,130}$/.test(String(placeSlug))
      || typeof caption !== 'string' || caption.trim().length < 3 || caption.length > 240
      || !isSafeImage(imageUrl)
      || (requestedVisibility != null && !['private', 'friends', 'public'].includes(requestedVisibility))
      || (visitedOn != null && (typeof visitedOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(visitedOn)))) {
      return response.status(400).json({ error: 'Indica lugar, descripción y una imagen válida (HTTPS o PNG/JPEG/WebP).' });
    }

    const accountVisibility = await getAccountVisibility(database, request.user.id);
    const enforcedVisibility = postVisibilityForAccount(accountVisibility);
    if (requestedVisibility) {
      if (accountVisibility !== 'public' && requestedVisibility === 'public') {
        return response.status(403).json({ error: 'Tu perfil es privado: no puedes hacer publicaciones públicas. Cambia tu cuenta a pública en Ajustes.' });
      }
      if (accountVisibility === 'public' && requestedVisibility !== 'public') {
        return response.status(403).json({ error: 'Tu perfil es público: no puedes hacer publicaciones privadas. Cambia tu cuenta a privada en Ajustes.' });
      }
    }

    const adultCheck = await moderateAdultContent({ imageUrl, text: caption, gemini });
    if (!adultCheck.allowed) {
      return response.status(400).json({ error: adultCheck.reason, blockedByAi: true });
    }

    const { rows: [photo] } = await database.query(
      `insert into rutea.community_photos (user_id, place_slug, caption, image_url, visibility, status, visited_on)
       select $1, slug, $2, $3, $4, case when $3 = 'public' then 'pendiente' else 'aprobada' end, coalesce($5::date, current_date)
       from rutea.places where slug = $6 returning id, status, visibility, visited_on`,
      [request.user.id, caption.trim(), imageUrl, enforcedVisibility, visitedOn, placeSlug],
    );
    if (!photo) return response.status(404).json({ error: 'Lugar no encontrado.' });
    broadcastRealtimeEvent('feed_updated', { reason: 'photo_created', postId: photo.id, visibility: enforcedVisibility });
    return response.status(201).json(photo);
  });

  // Persistent real-time likes on photos and routes
  router.post('/posts/:postType/:postId/like', async (request, response) => {
    const { postType, postId } = request.params;
    if (!['photo', 'route'].includes(postType) || !uuid.test(postId)) {
      return response.status(400).json({ error: 'Publicación inválida.' });
    }

    const postQuery = postType === 'photo'
      ? `select ph.id, ph.user_id, p.name as label from rutea.community_photos ph join rutea.places p on p.slug = ph.place_slug where ph.id = $1`
      : `select r.id, r.user_id, r.title as label from rutea.shared_routes r where r.id = $1`;
    const { rows: [post] } = await database.query(postQuery, [postId]);
    if (!post) return response.status(404).json({ error: 'Publicación no encontrada.' });

    const { rows: [existing] } = await database.query(
      `select id from rutea.community_likes where user_id = $1 and post_type = $2 and post_id = $3`,
      [request.user.id, postType, postId],
    );

    let liked = false;
    if (existing) {
      await database.query('delete from rutea.community_likes where id = $1', [existing.id]);
      liked = false;
    } else {
      await database.query(
        `insert into rutea.community_likes (user_id, post_type, post_id) values ($1, $2, $3) on conflict do nothing`,
        [request.user.id, postType, postId],
      );
      liked = true;
      if (post.user_id !== request.user.id) {
        await createNotification(database, {
          userId: post.user_id,
          actorId: request.user.id,
          category: 'interaccion',
          type: 'post_like',
          title: `${request.user.display_name} le dio Me gusta a tu ${postType === 'photo' ? 'postal' : 'ruta'}`,
          body: post.label ? `En "${post.label}".` : 'Tocá para ver tu publicación en Comunidad.',
          targetType: 'user_profile',
          targetId: request.user.id,
        });
      }
    }

    const { rows: [countRow] } = await database.query(
      `select count(*)::int as total from rutea.community_likes where post_type = $1 and post_id = $2`,
      [postType, postId],
    );
    const likeCount = countRow?.total ?? 0;

    broadcastRealtimeEvent('like_updated', {
      postType,
      postId,
      likeCount,
      actorId: request.user.id,
      liked,
    });

    return response.json({ liked, likeCount, postType, postId });
  });

  // Public / friend profile view for any traveler
  router.get('/users/:userId/profile', async (request, response) => {
    const { userId } = request.params;
    if (!uuid.test(userId)) return response.status(400).json({ error: 'Identificador de usuario inválido.' });

    const { rows: [user] } = await database.query(`
      select u.id, u.display_name, u.role, u.home_province_slug, u.avatar_url, u.banner_url, u.banner_caption, u.bio,
        coalesce(up.passport_visibility, 'private') as passport_visibility
      from rutea.users u
      left join rutea.user_preferences up on up.user_id = u.id
      where u.id = $1
    `, [userId]);
    if (!user) return response.status(404).json({ error: 'Perfil no encontrado.' });

    const isSelf = user.id === request.user.id;
    let friendshipStatus = isSelf ? 'self' : 'none';
    if (!isSelf) {
      const { rows: [fr] } = await database.query(`
        select user_id, friend_id, status from rutea.friendships
        where (user_id = $1 and friend_id = $2) or (user_id = $2 and friend_id = $1)
        limit 1
      `, [request.user.id, user.id]);
      if (fr) {
        if (fr.status === 'accepted') friendshipStatus = 'accepted';
        else if (fr.user_id === request.user.id) friendshipStatus = 'pending_outgoing';
        else friendshipStatus = 'pending_incoming';
      }
    }

    const isPublic = user.passport_visibility === 'public';
    const canViewContent = isSelf || isPublic || friendshipStatus === 'accepted';

    const [{ rows: [visitStats] }, { rows: [likesStats] }] = await Promise.all([
      database.query(`
        select count(*)::int as visits_count,
          count(distinct coalesce(v.province_slug, c.province_slug, p.province_slug))::int as provinces_count
        from rutea.visits v
        left join rutea.places p on p.slug = v.place_slug
        left join rutea.cantons c on c.code = v.canton_code
        where v.user_id = $1
      `, [user.id]),
      database.query(`
        select (
          (select count(*)::int from rutea.community_likes cl join rutea.community_photos ph on cl.post_id = ph.id and cl.post_type = 'photo' where ph.user_id = $1)
          + (select count(*)::int from rutea.community_likes cl join rutea.shared_routes r on cl.post_id = r.id and cl.post_type = 'route' where r.user_id = $1)
        )::int as likes_received
      `, [user.id]),
    ]);

    let photos = [];
    let routes = [];
    if (canViewContent) {
      const [photosRes, routesRes] = await Promise.all([
        database.query(`
          select ph.id, ph.user_id as author_id, ph.place_slug, p.name as place_name, ph.caption, ph.image_url, ph.visibility, ph.status, ph.created_at,
            (select count(*)::int from rutea.community_likes cl where cl.post_type = 'photo' and cl.post_id = ph.id) as like_count,
            exists (select 1 from rutea.community_likes cl where cl.post_type = 'photo' and cl.post_id = ph.id and cl.user_id = $2) as liked_by_me
          from rutea.community_photos ph
          join rutea.places p on p.slug = ph.place_slug
          where ph.user_id = $1 and ($3::boolean = true or ph.status = 'aprobada')
          order by ph.created_at desc limit 48
        `, [user.id, request.user.id, isSelf]),
        database.query(`
          select r.id, r.user_id as author_id, r.title, r.province_slug, r.theme, r.duration_days, r.summary,
            coalesce(r.visibility, 'public') as visibility, r.status, r.created_at,
            (select count(*)::int from rutea.community_likes cl where cl.post_type = 'route' and cl.post_id = r.id) as like_count,
            exists (select 1 from rutea.community_likes cl where cl.post_type = 'route' and cl.post_id = r.id and cl.user_id = $2) as liked_by_me
          from rutea.shared_routes r
          where r.user_id = $1 and ($3::boolean = true or r.status = 'aprobada')
          order by r.created_at desc limit 30
        `, [user.id, request.user.id, isSelf]),
      ]);
      photos = photosRes.rows;
      routes = routesRes.rows;
    }

    return response.json({
      profile: {
        id: user.id,
        display_name: user.display_name,
        role: user.role,
        home_province_slug: user.home_province_slug,
        avatar_url: user.avatar_url,
        banner_url: user.banner_url,
        banner_caption: user.banner_caption,
        bio: user.bio,
        passport_visibility: isPublic ? 'public' : 'private',
        created_at: null,
      },
      isSelf,
      friendshipStatus,
      locked: !canViewContent,
      stats: {
        visits: visitStats?.visits_count ?? 0,
        provinces: visitStats?.provinces_count ?? 0,
        posts: photos.length + routes.length,
        likesReceived: likesStats?.likes_received ?? 0,
      },
      photos,
      routes,
    });
  });

  // Notifications center (interactions, events, and RUTEA announcements)
  router.get('/notifications', async (request, response) => {
    await ensurePlatformNotifications(database, request.user.id);
    const { rows } = await database.query(`
      select n.id, n.category, n.type, n.title, n.body, n.target_type, n.target_id, n.is_read, n.created_at,
        n.actor_id, u.display_name as actor_name, u.avatar_url as actor_avatar
      from rutea.user_notifications n
      left join rutea.users u on u.id = n.actor_id
      where n.user_id = $1
      order by n.created_at desc
      limit 60
    `, [request.user.id]);
    const unreadCount = rows.filter((item) => !item.is_read).length;
    return response.json({ notifications: rows, unreadCount });
  });

  router.patch('/notifications/:id/read', async (request, response) => {
    const { id } = request.params;
    if (!uuid.test(id)) return response.status(400).json({ error: 'Notificación inválida.' });
    await database.query(
      'update rutea.user_notifications set is_read = true where id = $1 and user_id = $2',
      [id, request.user.id],
    );
    return response.json({ ok: true });
  });

  router.post('/notifications/read-all', async (request, response) => {
    await database.query(
      'update rutea.user_notifications set is_read = true where user_id = $1 and is_read = false',
      [request.user.id],
    );
    return response.json({ ok: true });
  });

  // Factual & accessibility corrections
  router.post('/corrections', privacyScanner, writing, async (request, response) => {
    const { placeSlug, fieldArea, details, sourceUrl = null } = request.body ?? {};
    if (!placeSlug || !['accessibility', 'hours', 'prices', 'location', 'menu', 'rural_community', 'other'].includes(fieldArea)
      || typeof details !== 'string' || details.trim().length < 5 || details.length > 1000
      || (sourceUrl && !/^https:\/\/\S+$/.test(String(sourceUrl)))) {
      return response.status(400).json({ error: 'Revisa el lugar, categoría, detalle y fuente oficial opcional (https://).' });
    }
    const { rows: [row] } = await database.query(
      `insert into rutea.place_corrections (place_slug, user_id, field_area, details, source_url)
       select slug, $2, $3, $4, $5 from rutea.places where slug = $1 returning id, status`,
      [placeSlug, request.user.id, fieldArea, details.trim(), sourceUrl || null],
    );
    if (!row) return response.status(404).json({ error: 'Lugar no encontrado.' });
    return response.status(201).json(row);
  });

  // Self-service upgrade from traveler to business role (keeps full normal user access)
  router.post('/business-role/activate', writing, async (request, response) => {
    if (request.user.role === 'traveler') {
      await database.query(`update rutea.users set role = 'business' where id = $1`, [request.user.id]);
      return response.json({ role: 'business', activated: true });
    }
    return response.json({ role: request.user.role, activated: false });
  });

  // Business profile management (business or admin role)
  router.get('/business-profile', async (request, response) => {
    const { rows: [profile] } = await database.query(
      `select * from rutea.business_profiles where user_id = $1`,
      [request.user.id],
    );
    return response.json({ profile: profile ?? null, role: request.user.role });
  });

  router.put('/business-profile', writing, async (request, response) => {
    if (!['business', 'admin'].includes(request.user.role)) {
      return response.status(403).json({ error: 'Activa primero el modo Negocio para administrar tu perfil comercial.' });
    }
    const {
      businessName,
      category = 'restaurant',
      provinceSlug = null,
      locationDetail = null,
      legalId = null,
      description = '',
      hours = null,
      phone = null,
      website = null,
      instagram = null,
      accessible7600 = false,
      petFriendly = false,
    } = request.body ?? {};

    const validCategories = ['nature', 'culture', 'restaurant', 'lodging', 'tour', 'craft', 'other'];
    if (typeof businessName !== 'string' || businessName.trim().length < 2 || businessName.length > 120) {
      return response.status(400).json({ error: 'Indica el nombre comercial de tu negocio (2 a 120 caracteres).' });
    }
    if (!validCategories.includes(category)) {
      return response.status(400).json({ error: 'Categoría comercial inválida.' });
    }
    if (website && !/^https:\/\/\S+$/i.test(String(website).trim())) {
      return response.status(400).json({ error: 'El sitio web debe iniciar con https://' });
    }

    const { rows: [profile] } = await database.query(`
      insert into rutea.business_profiles (
        user_id, business_name, category, province_slug, location_detail, legal_id,
        description, hours, phone, website, instagram, accessible_7600, pet_friendly, updated_at
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now())
      on conflict (user_id) do update set
        business_name = excluded.business_name,
        category = excluded.category,
        province_slug = excluded.province_slug,
        location_detail = excluded.location_detail,
        legal_id = excluded.legal_id,
        description = excluded.description,
        hours = excluded.hours,
        phone = excluded.phone,
        website = excluded.website,
        instagram = excluded.instagram,
        accessible_7600 = excluded.accessible_7600,
        pet_friendly = excluded.pet_friendly,
        updated_at = now()
      returning *
    `, [
      request.user.id,
      businessName.trim(),
      category,
      provinceSlug || null,
      locationDetail ? String(locationDetail).trim().slice(0, 180) : null,
      legalId ? String(legalId).trim().slice(0, 40) : null,
      String(description || '').trim().slice(0, 1000),
      hours ? String(hours).trim().slice(0, 160) : null,
      phone ? String(phone).trim().slice(0, 40) : null,
      website ? String(website).trim().slice(0, 240) : null,
      instagram ? String(instagram).trim().slice(0, 120) : null,
      Boolean(accessible7600),
      Boolean(petFriendly),
    ]);
    return response.json({ profile });
  });

  // Business claims (business or admin role)
  router.get('/business-claims', async (request, response) => {
    const isMod = staff.has(request.user.role);
    const { rows } = await database.query(`
      select c.*, p.name as place_name, u.display_name as requester_name
      from rutea.business_claims c
      join rutea.places p on p.slug = c.place_slug
      join rutea.users u on u.id = c.user_id
      where ($1::boolean = true or c.user_id = $2)
      order by c.created_at desc limit 50
    `, [isMod, request.user.id]);
    return response.json({ claims: rows });
  });

  router.post('/business-claims', writing, async (request, response) => {
    if (!['business', 'admin'].includes(request.user.role)) {
      return response.status(403).json({ error: 'Solo cuentas de negocio o administración pueden reclamar una ficha.' });
    }
    const { placeSlug, businessLegalId, contactNote, proposedHours = null, proposedWebsite = null } = request.body ?? {};
    if (!placeSlug || typeof businessLegalId !== 'string' || businessLegalId.trim().length < 4 || businessLegalId.length > 40
      || typeof contactNote !== 'string' || contactNote.trim().length < 5 || contactNote.length > 500
      || (proposedWebsite && !/^https:\/\/\S+$/.test(String(proposedWebsite)))) {
      return response.status(400).json({ error: 'Revisa el lugar, cédula jurídica/identificación y nota de contacto.' });
    }
    const { rows: [row] } = await database.query(
      `insert into rutea.business_claims (place_slug, user_id, business_legal_id, contact_note, proposed_hours, proposed_website)
       select slug, $2, $3, $4, $5, $6 from rutea.places where slug = $1 returning id, status`,
      [placeSlug, request.user.id, businessLegalId.trim(), contactNote.trim(), proposedHours ? String(proposedHours).slice(0, 120) : null, proposedWebsite || null],
    );
    if (!row) return response.status(404).json({ error: 'Lugar no encontrado.' });
    return response.status(201).json(row);
  });

  // Unified moderator queue for shared routes, community photos, corrections, and business claims
  router.get('/moderation', moderate, async (_request, response) => {
    const [routesRes, photosRes, correctionsRes, claimsRes] = await Promise.all([
      database.query(`select r.*, u.display_name as author_name from rutea.shared_routes r join rutea.users u on u.id = r.user_id where r.status = 'pendiente' order by r.created_at limit 50`),
      database.query(`select ph.*, p.name as place_name, u.display_name as author_name from rutea.community_photos ph join rutea.places p on p.slug = ph.place_slug join rutea.users u on u.id = ph.user_id where ph.status = 'pendiente' and ph.visibility = 'public' order by ph.created_at limit 50`),
      database.query(`select c.*, p.name as place_name from rutea.place_corrections c join rutea.places p on p.slug = c.place_slug where c.status = 'pendiente' order by c.created_at limit 50`),
      database.query(`select b.*, p.name as place_name, u.display_name as requester_name from rutea.business_claims b join rutea.places p on p.slug = b.place_slug join rutea.users u on u.id = b.user_id where b.status = 'pendiente' order by b.created_at limit 50`),
    ]);
    return response.json({
      routes: routesRes.rows,
      photos: photosRes.rows,
      corrections: correctionsRes.rows,
      claims: claimsRes.rows,
    });
  });

  router.patch('/moderation/:kind/:id', moderate, async (request, response) => {
    const { kind, id } = request.params;
    const { status } = request.body ?? {};
    if (!uuid.test(id)) return response.status(400).json({ error: 'Identificador inválido.' });
    const tableMap = {
      route: { table: 'rutea.shared_routes', allowed: ['aprobada', 'oculta'] },
      photo: { table: 'rutea.community_photos', allowed: ['aprobada', 'oculta'] },
      correction: { table: 'rutea.place_corrections', allowed: ['aprobada', 'rechazada'] },
      claim: { table: 'rutea.business_claims', allowed: ['aprobada', 'rechazada'] },
    };
    const target = tableMap[kind];
    if (!target || !target.allowed.includes(status)) return response.status(400).json({ error: 'Decisión inválida.' });
    const { rowCount } = await database.query(`update ${target.table} set status = $1 where id = $2`, [status, id]);
    if (!rowCount) return response.status(404).json({ error: 'Registro no encontrado.' });
    return response.json({ status });
  });

  return router;
}

module.exports = { createCommunityRouter };
