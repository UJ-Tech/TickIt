const { AppError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const WORKSPACE_COLUMNS = 'id, name, kind, owner_id, icon, settings, created_at, updated_at';

async function listWorkspaces(userClient) {
  const { data, error } = await userClient
    .from('workspaces')
    .select(WORKSPACE_COLUMNS)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });

  if (error) {
    logger.warn('Failed to list workspaces', { code: error.code });
    throw new AppError(500, 'internal_error', 'Unable to fetch workspaces.');
  }

  return data || [];
}

async function getWorkspaceById(userClient, workspaceId) {
  const { data, error } = await userClient
    .from('workspaces')
    .select(WORKSPACE_COLUMNS)
    .eq('id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) {
    logger.warn('Failed to fetch workspace', { code: error.code });
    throw new AppError(500, 'internal_error', 'Unable to fetch workspace.');
  }

  if (!data) {
    throw new AppError(404, 'not_found', 'Workspace not found.');
  }

  return data;
}

/**
 * Create a workspace owned by the caller. The database trigger adds the owner
 * membership, so the new workspace is immediately usable.
 */
async function createWorkspace(userClient, userId, payload) {
  const { data, error } = await userClient
    .from('workspaces')
    .insert({ ...payload, owner_id: userId })
    .select(WORKSPACE_COLUMNS)
    .single();

  if (error) {
    logger.warn('Failed to create workspace', { code: error.code });
    throw new AppError(400, 'create_failed', 'Unable to create workspace.');
  }

  return data;
}

/**
 * Patch a workspace. `settings` is merged into the stored JSON so partial
 * updates never drop keys the client does not know about.
 */
async function updateWorkspace(userClient, workspaceId, updates) {
  const payload = { ...updates };

  if (updates.settings) {
    const current = await getWorkspaceById(userClient, workspaceId);
    payload.settings = { ...(current.settings || {}), ...updates.settings };
  }

  const { data, error } = await userClient
    .from('workspaces')
    .update(payload)
    .eq('id', workspaceId)
    .is('deleted_at', null)
    .select(WORKSPACE_COLUMNS)
    .maybeSingle();

  if (error) {
    logger.warn('Failed to update workspace', { code: error.code });
    throw new AppError(400, 'update_failed', 'Unable to update workspace.');
  }

  if (!data) {
    throw new AppError(404, 'not_found', 'Workspace not found.');
  }

  return data;
}

module.exports = {
  listWorkspaces,
  getWorkspaceById,
  createWorkspace,
  updateWorkspace,
};

