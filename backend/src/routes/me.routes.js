const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');

function createMeRouter({ meController, authenticate }) {
  const router = express.Router();

  router.use(authenticate);

  router.get('/profile', asyncHandler(meController.getProfile));
  router.patch('/profile', asyncHandler(meController.patchProfile));
  router.get('/preferences', asyncHandler(meController.getPreferences));
  router.patch('/preferences', asyncHandler(meController.patchPreferences));

  return router;
}

module.exports = { createMeRouter };

