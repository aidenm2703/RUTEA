const { Router } = require('express');
const { createSocialController } = require('../controllers/social.controller');
const { asyncHandler } = require('../middlewares/asyncHandler');
const { validate } = require('../middlewares/validate');

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validFriend = validate(({ params }) => uuid.test(params.friendId) || 'Identificador de viajero inválido.');
const validPhoto = validate(({ params }) => uuid.test(params.photoId) || 'Identificador de foto inválido.');

function createSocialRouter(database, authenticate, routing) {
  const router = Router();
  const controller = createSocialController(database, routing);
  router.use(authenticate);
  router.get('/friends', asyncHandler(controller.friends));
  router.post('/friends/:friendId', validFriend, asyncHandler(controller.requestFriend));
  router.post('/friends/:friendId/accept', validFriend, asyncHandler(controller.acceptFriend));
  router.get('/friends/:friendId/year-in-review', validFriend, asyncHandler(controller.friendYearReview));
  router.get('/year-in-review', asyncHandler(controller.yearReview));
  router.post('/year-in-review/share', asyncHandler(controller.shareYearReview));
  router.patch('/community-photos/:photoId/visibility', validPhoto, asyncHandler(controller.updatePhotoVisibility));
  return router;
}

module.exports = { createSocialRouter };
