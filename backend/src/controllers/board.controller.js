const boardService = require('../services/board.service');
const { validateBoardCreate, validateBoardPatch } = require('../validators/board.validator');
const { validateColumnCreate, validateColumnPatch } = require('../validators/boardColumn.validator');

function createBoardController(service = boardService) {
  async function list(req, res) {
    const boards = await service.listBoards(req.supabase, req.params.workspaceId);
    res.status(200).json({ boards });
  }
  async function create(req, res) {
    const payload = validateBoardCreate(req.body);
    const board = await service.createBoard(req.supabase, req.params.workspaceId, req.user.id, payload);
    res.status(201).json({ board });
  }
  async function getById(req, res) {
    const board = await service.getBoard(req.supabase, req.params.workspaceId, req.params.boardId);
    res.status(200).json({ board });
  }
  async function patch(req, res) {
    const updates = validateBoardPatch(req.body);
    const board = await service.updateBoard(req.supabase, req.params.workspaceId, req.params.boardId, updates);
    res.status(200).json({ board });
  }
  async function softDelete(req, res) {
    const result = await service.softDeleteBoard(req.supabase, req.params.workspaceId, req.params.boardId);
    res.status(200).json(result);
  }
  async function hardDelete(req, res) {
    const result = await service.hardDeleteBoard(req.supabase, req.params.workspaceId, req.params.boardId);
    res.status(200).json(result);
  }

  async function listColumns(req, res) {
    const columns = await service.listColumns(req.supabase, req.params.workspaceId, req.params.boardId);
    res.status(200).json({ columns });
  }
  async function createColumn(req, res) {
    const payload = validateColumnCreate(req.body);
    const column = await service.createColumn(req.supabase, req.params.workspaceId, req.params.boardId, payload);
    res.status(201).json({ column });
  }
  async function patchColumn(req, res) {
    const updates = validateColumnPatch(req.body);
    const column = await service.updateColumn(req.supabase, req.params.workspaceId, req.params.boardId, req.params.columnId, updates);
    res.status(200).json({ column });
  }
  async function softDeleteColumn(req, res) {
    const result = await service.softDeleteColumn(req.supabase, req.params.workspaceId, req.params.boardId, req.params.columnId);
    res.status(200).json(result);
  }
  async function hardDeleteColumn(req, res) {
    const result = await service.hardDeleteColumn(req.supabase, req.params.workspaceId, req.params.boardId, req.params.columnId);
    res.status(200).json(result);
  }

  return { list, create, getById, patch, softDelete, hardDelete, listColumns, createColumn, patchColumn, softDeleteColumn, hardDeleteColumn };
}

module.exports = { createBoardController };
