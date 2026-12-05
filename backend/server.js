const { loadConfig } = require('./src/config/env');
const { createAnonClient } = require('./src/config/supabase');
const { createApp } = require('./src/app');
const logger = require('./src/utils/logger');

let server;

function start() {
  const config = loadConfig();
  // Initialize base Supabase client to verify configuration at startup
  createAnonClient(config);

  const app = createApp(config);

  server = app.listen(config.port, () => {
    logger.info('TickIt backend server started', {
      port: config.port,
      nodeEnv: config.nodeEnv,
    });
  });

  const shutdown = (signal) => {
    logger.info('Shutdown signal received', { signal });
    if (!server) {
      process.exit(0);
    }
    server.close((err) => {
      if (err) {
        logger.error('Error during server shutdown', { errorMessage: err.message });
        process.exit(1);
      }
      logger.info('Server closed cleanly');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start();

