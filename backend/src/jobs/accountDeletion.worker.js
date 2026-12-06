const { AppError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const DUE_JOB_COLUMNS =
  'id, user_id, status, scheduled_for, attempt_count';

/**
 * Permanently remove due accounts outside the HTTP request that scheduled
 * them. Invoke this once per day (or more often) with a service-role client.
 *
 * Team-owned workspaces are intentionally not destroyed by an account delete:
 * their ownership must be transferred or the workspace explicitly closed
 * first. Personal workspaces are deleted before the Auth user so their
 * workspace-scoped data cascades with them.
 */
async function processDueAccountDeletions(adminClient, { now = new Date(), limit = 100 } = {}) {
  if (!adminClient?.from || !adminClient?.auth?.admin?.deleteUser) {
    throw new AppError(500, 'worker_misconfigured', 'Account deletion worker is not configured.');
  }

  const { data: jobs, error } = await adminClient
    .from('deletion_jobs')
    .select(DUE_JOB_COLUMNS)
    .in('status', ['scheduled', 'failed'])
    .lte('scheduled_for', now.toISOString())
    .order('scheduled_for', { ascending: true })
    .limit(limit);

  if (error) {
    throw new AppError(500, 'worker_query_failed', 'Unable to load due account deletions.');
  }

  const summary = { examined: (jobs || []).length, deleted: 0, failed: 0, skipped: 0 };

  for (const job of jobs || []) {
    const claimed = await claimJob(adminClient, job, now);
    if (!claimed) {
      summary.skipped += 1;
      continue;
    }

    try {
      await purgeOwnedPersonalWorkspaces(adminClient, job.user_id);
      const { error: deleteError } = await adminClient.auth.admin.deleteUser(job.user_id, false);
      if (deleteError) throw deleteError;

      // Deleting auth.users cascades the profile and deletion job. There is no
      // account left to expose a "completed" status to, so the terminal audit
      // event belongs in service logs rather than a surviving user row.
      summary.deleted += 1;
      logger.info('Account deletion completed', { deletionJobId: job.id });
    } catch (cause) {
      summary.failed += 1;
      await markJobFailed(adminClient, job.id, now, cause);
      logger.error('Account deletion failed', {
        deletionJobId: job.id,
        errorCode: safeFailureCode(cause),
      });
    }
  }

  return summary;
}

async function claimJob(adminClient, job, now) {
  const { data, error } = await adminClient
    .from('deletion_jobs')
    .update({
      status: 'processing',
      processing_at: now.toISOString(),
      failed_at: null,
      failure_code: null,
      attempt_count: Number(job.attempt_count || 0) + 1,
    })
    .eq('id', job.id)
    .in('status', ['scheduled', 'failed'])
    .select('id')
    .maybeSingle();

  if (error) throw error;
  return Boolean(data);
}

async function purgeOwnedPersonalWorkspaces(adminClient, userId) {
  const { data: workspaces, error } = await adminClient
    .from('workspaces')
    .select('id, kind')
    .eq('owner_id', userId)
    .is('deleted_at', null);

  if (error) throw error;

  const teamWorkspace = (workspaces || []).find((workspace) => workspace.kind === 'team');
  if (teamWorkspace) {
    const errorWithCode = new Error('Transfer or close owned team workspaces before deleting this account.');
    errorWithCode.code = 'team_workspace_requires_transfer';
    throw errorWithCode;
  }

  for (const workspace of workspaces || []) {
    const { error: deleteError } = await adminClient
      .from('workspaces')
      .delete()
      .eq('id', workspace.id)
      .eq('owner_id', userId);
    if (deleteError) throw deleteError;
  }
}

async function markJobFailed(adminClient, jobId, now, cause) {
  const { error } = await adminClient
    .from('deletion_jobs')
    .update({
      status: 'failed',
      failed_at: now.toISOString(),
      failure_code: safeFailureCode(cause),
    })
    .eq('id', jobId)
    .eq('status', 'processing');
  if (error) throw error;
}

function safeFailureCode(cause) {
  const raw = String(cause?.code || 'delete_failed');
  return raw.replace(/[^a-z0-9_:-]/gi, '_').slice(0, 80);
}

module.exports = {
  processDueAccountDeletions,
  purgeOwnedPersonalWorkspaces,
};
