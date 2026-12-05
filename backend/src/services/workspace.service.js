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

module.exports = {
  listWorkspaces,
  getWorkspaceById,
};

