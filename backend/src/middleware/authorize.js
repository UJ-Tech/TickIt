const { AppError } = require('../middleware/errorHandler');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

/**
 * Verifies that the authenticated user (req.user.id) has an active membership
 * in req.params.workspaceId using the user-scoped Supabase client.
 */
function requireWorkspaceMember() {
  return async function authorizeWorkspaceMember(req, res, next) {
    try {
      const { workspaceId } = req.params;
      if (!isValidUuid(workspaceId)) {
        return next(new AppError(400, 'invalid_workspace_id', 'Invalid workspace ID format.'));
      }

      const { data: membership, error } = await req.supabase
        .from('memberships')
        .select('id, workspace_id, user_id, role, status')
        .eq('workspace_id', workspaceId)
        .eq('user_id', req.user.id)
        .eq('status', 'active')
        .maybeSingle();

      if (error) {
        return next(new AppError(500, 'internal_error', 'Unable to verify workspace membership.'));
      }

      if (!membership) {
        return next(new AppError(403, 'forbidden', 'You do not have access to this workspace.'));
      }

      req.membership = membership;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = {
  isValidUuid,
  requireWorkspaceMember,
};

