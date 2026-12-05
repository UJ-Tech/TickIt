const inviteService = require('../services/invite.service');
const { validateInviteCreate, validateInviteAccept } = require('../validators/invite.validator');

function createInviteController(service = inviteService, mailService = null) {
  async function list(req, res) {
    const invites = await service.listInvites(req.supabase, req.params.workspaceId);
    res.status(200).json({ invites });
  }

  async function create(req, res) {
    const payload = validateInviteCreate(req.body);
    const result = await service.createInvite(
      req.supabase,
      req.params.workspaceId,
      req.user.id,
      payload,
      mailService
    );
    res.status(201).json(result);
  }

  async function revoke(req, res) {
    const result = await service.revokeInvite(
      req.supabase,
      req.params.workspaceId,
      req.params.inviteId
    );
    res.status(200).json(result);
  }

  async function accept(req, res) {
    const { token } = validateInviteAccept(req.body);
    const result = await service.acceptInvite(req.supabase, token);
    res.status(200).json(result);
  }

  async function leave(req, res) {
    const result = await service.leaveWorkspace(req.supabase, req.params.workspaceId);
    res.status(200).json(result);
  }

  return {
    list,
    create,
    revoke,
    accept,
    leave,
  };
}

module.exports = { createInviteController };
