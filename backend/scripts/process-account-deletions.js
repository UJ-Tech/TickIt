const { loadConfig } = require('../src/config/env');
const { createAdminClient } = require('../src/config/supabase');
const { processDueAccountDeletions } = require('../src/jobs/accountDeletion.worker');
const logger = require('../src/utils/logger');

async function main() {
  const config = loadConfig();
  const adminClient = createAdminClient(config);
  const summary = await processDueAccountDeletions(adminClient);
  logger.info('Account deletion worker finished', summary);
}

main().catch((error) => {
  logger.error('Account deletion worker failed', {
    code: error?.code || 'worker_failed',
    errorMessage: error?.message || 'Unknown worker failure',
  });
  process.exitCode = 1;
});
