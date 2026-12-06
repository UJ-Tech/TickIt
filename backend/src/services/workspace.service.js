const { randomUUID } = require('node:crypto');

const { AppError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const WORKSPACE_COLUMNS = 'id, name, kind, owner_id, icon, settings, created_at, updated_at';
const MEMBER_COLUMNS = 'user_id, role, status, joined_at';
const MEMBER_PROFILE_COLUMNS = 'id, name, job_title, avatar_url';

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
 * Return the active people in a workspace for assignment controls. Profiles
 * are deliberately reduced to collaboration-safe fields; membership roles
 * remain authoritative and are never editable through this endpoint.
 */
async function listWorkspaceMembers(userClient, workspaceId) {
  const { data: memberships, error: membershipsError } = await userClient
    .from('memberships')
    .select(MEMBER_COLUMNS)
    .eq('workspace_id', workspaceId)
    .eq('status', 'active')
    .order('joined_at', { ascending: true });

  if (membershipsError) {
    logger.warn('Failed to list workspace members', { code: membershipsError.code });
    throw new AppError(500, 'internal_error', 'Unable to fetch workspace members.');
  }

  const activeMembers = memberships || [];
  if (activeMembers.length === 0) return [];

  const memberIds = activeMembers.map((membership) => membership.user_id);
  const { data: profiles, error: profilesError } = await userClient
    .from('profiles')
    .select(MEMBER_PROFILE_COLUMNS)
    .in('id', memberIds);

  if (profilesError) {
    logger.warn('Failed to list workspace member profiles', { code: profilesError.code });
    throw new AppError(500, 'internal_error', 'Unable to fetch workspace members.');
  }

  const profilesById = new Map((profiles || []).map((profile) => [profile.id, profile]));
  return activeMembers.map((membership) => {
    const profile = profilesById.get(membership.user_id) || {};
    return {
      id: membership.user_id,
      name: profile.name || 'Workspace member',
      job_title: profile.job_title || null,
      avatar_url: profile.avatar_url || null,
      role: membership.role,
      joined_at: membership.joined_at,
    };
  });
}

/**
 * Create a workspace owned by the caller. The database trigger adds the owner
 * membership, so the new workspace is immediately usable.
 */
async function createWorkspace(userClient, userId, payload) {
  const id = randomUUID();

  // Insert without RETURNING. The owner membership is written by an AFTER
  // INSERT trigger, and the SELECT policy that governs a RETURNING clause is
  // evaluated before that trigger runs — so `insert(...).select()` fails with
  // 42501 on a project without migration 0012. Reading the row in a second
  // statement sees the membership and always works.
  const { error } = await userClient
    .from('workspaces')
    .insert({ ...payload, id, owner_id: userId });

  if (error) {
    logger.warn('Failed to create workspace', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    throw new AppError(400, 'create_failed', 'Unable to create workspace.');
  }

  try {
    return await getWorkspaceById(userClient, id);
  } catch (readError) {
    logger.warn('Created workspace but could not read it back', {
      code: readError?.code,
      message: readError?.message,
    });
    throw new AppError(400, 'create_failed', 'Unable to create workspace.');
  }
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
    logger.warn('Failed to update workspace', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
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
  listWorkspaceMembers,
  createWorkspace,
  updateWorkspace,
};

