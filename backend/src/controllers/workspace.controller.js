const workspaceService = require('../services/workspace.service');
const {
  validateWorkspaceCreate,
  validateWorkspacePatch,
} = require('../validators/workspace.validator');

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

  async function listMembers(req, res) {
    const members = await service.listWorkspaceMembers(
      req.supabase,
      req.params.workspaceId,
    );
    res.status(200).json({ members });
  }

  async function create(req, res) {
    const payload = validateWorkspaceCreate(req.body);
    const workspace = await service.createWorkspace(
      req.supabase,
      req.user.id,
      payload
    );
    res.status(201).json({ workspace });
  }

  async function update(req, res) {
    const updates = validateWorkspacePatch(req.body);
    const workspace = await service.updateWorkspace(
      req.supabase,
      req.params.workspaceId,
      updates
    );
    res.status(200).json({ workspace });
  }

  return {
    list,
    getById,
    listMembers,
    create,
    update,
  };
}

module.exports = { createWorkspaceController };

