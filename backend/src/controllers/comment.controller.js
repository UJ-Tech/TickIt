const commentService = require('../services/comment.service');
const { validateCommentCreate, validateCommentPatch } = require('../validators/comment.validator');

function createCommentController(service = commentService) {
  async function list(req, res) {
    const comments = await service.listComments(req.supabase, req.params.workspaceId, req.params.taskId);
    res.status(200).json({ comments });
  }
  async function create(req, res) {
    const payload = validateCommentCreate(req.body);
    const comment = await service.createComment(req.supabase, req.params.workspaceId, req.params.taskId, req.user.id, payload);
    res.status(201).json({ comment });
  }
  async function patch(req, res) {
    const updates = validateCommentPatch(req.body);
    const comment = await service.patchComment(
      req.supabase,
      req.params.workspaceId,
      req.params.taskId,
      req.params.commentId,
      updates,
      req.membership,
      req.user.id
    );
    res.status(200).json({ comment });
  }
  async function softDelete(req, res) {
    const result = await service.softDeleteComment(
      req.supabase,
      req.params.workspaceId,
      req.params.taskId,
      req.params.commentId,
      req.membership,
      req.user.id
    );
    res.status(200).json(result);
  }
  async function hardDelete(req, res) {
    const result = await service.hardDeleteComment(req.supabase, req.params.workspaceId, req.params.taskId, req.params.commentId);
    res.status(200).json(result);
  }
  return { list, create, patch, softDelete, hardDelete };
}

module.exports = { createCommentController };
