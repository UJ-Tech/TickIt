const taskService = require('../services/task.service');
const { validateTaskCreate, validateTaskPatch } = require('../validators/task.validator');
const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

function parseTaskFilters(query) {
  const filters = {};
  if (query.board_id !== undefined) {
    if (!isValidUuid(query.board_id)) throw new AppError(400, 'invalid_query', 'board_id must be a valid UUID.');
    filters.board_id = query.board_id;
  }
  if (query.column_id !== undefined) {
    if (!isValidUuid(query.column_id)) throw new AppError(400, 'invalid_query', 'column_id must be a valid UUID.');
    filters.column_id = query.column_id;
  }
  if (query.status !== undefined) {
    const allowed = new Set(['inbox', 'todo', 'in_progress', 'done', 'archived']);
    if (!allowed.has(query.status)) throw new AppError(400, 'invalid_query', 'status filter is invalid.');
    filters.status = query.status;
  }
  if (query.assigned_to !== undefined) {
    if (!isValidUuid(query.assigned_to)) throw new AppError(400, 'invalid_query', 'assigned_to must be a valid UUID.');
    filters.assigned_to = query.assigned_to;
  }
  return filters;
}

function createTaskController(service = taskService) {
  async function list(req, res) {
    const filters = parseTaskFilters(req.query || {});
    const tasks = await service.listTasks(req.supabase, req.params.workspaceId, filters);
    res.status(200).json({ tasks });
  }
  async function create(req, res) {
    const payload = validateTaskCreate(req.body);
    const task = await service.createTask(req.supabase, req.params.workspaceId, req.user.id, payload);
    res.status(201).json({ task });
  }
  async function getById(req, res) {
    const task = await service.getTask(req.supabase, req.params.workspaceId, req.params.taskId);
    res.status(200).json({ task });
  }
  async function patch(req, res) {
    const updates = validateTaskPatch(req.body);
    const task = await service.updateTask(req.supabase, req.params.workspaceId, req.params.taskId, updates);
    res.status(200).json({ task });
  }
  async function softDelete(req, res) {
    const result = await service.softDeleteTask(req.supabase, req.params.workspaceId, req.params.taskId);
    res.status(200).json(result);
  }
  async function hardDelete(req, res) {
    const result = await service.hardDeleteTask(req.supabase, req.params.workspaceId, req.params.taskId);
    res.status(200).json(result);
  }
  return { list, create, getById, patch, softDelete, hardDelete };
}

module.exports = { createTaskController };
