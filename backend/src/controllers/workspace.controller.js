const workspaceService = require('../services/workspace.service');

function createWorkspaceController(service = workspaceService) {
  async function list(req, res) {
    const workspaces = await service.listWorkspaces(req.supabase);
    res.status(200).json({ workspaces });
  }

  async function getById(req, res) {
    const workspace = await service.getWorkspaceById(req.supabase, req.params.workspaceId);
    res.status(200).json({
      workspace,
      membership: {
        role: req.membership.role,
        status: req.membership.status,
      },
    });
  }

  return {
    list,
    getById,
  };
}

module.exports = { createWorkspaceController };

