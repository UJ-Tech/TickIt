const express = require('express');
const { createHealthController } = require('../controllers/health.controller');

function createHealthRouter({ supabase } = {}) {
  const router = express.Router();
  const controller = createHealthController({ supabase });

  router.get('/', controller.getHealth);
  router.get('/db', controller.getDatabaseHealth);

  return router;
}

module.exports = { createHealthRouter };
