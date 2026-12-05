const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const TRIGGERS = new Set(['task.completed', 'task.approved', 'note.approved', 'approval.approved']);
const ACTIONS = new Set(['create_task', 'send_notification']);
const STATUSES = new Set(['active', 'paused']);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function validateRuleCreate(body) {
  assertObjectBody(body);

  if (typeof body.name !== 'string' || body.name.trim().length < 1 || body.name.trim().length > 120) {
    throw new AppError(422, 'validation_failed', 'name must be a string between 1 and 120 characters.');
  }
  if (typeof body.trigger_event !== 'string' || !TRIGGERS.has(body.trigger_event)) {
    throw new AppError(422, 'validation_failed', `trigger_event must be one of: ${Array.from(TRIGGERS).join(', ')}.`);
  }
  if (typeof body.action_type !== 'string' || !ACTIONS.has(body.action_type)) {
    throw new AppError(422, 'validation_failed', `action_type must be one of: ${Array.from(ACTIONS).join(', ')}.`);
  }

  const payload = {
    name: body.name.trim(),
    trigger_event: body.trigger_event,
    action_type: body.action_type,
    action_config: {},
  };

  if (body.target_workspace_id !== undefined) {
    if (body.target_workspace_id !== null && !isValidUuid(body.target_workspace_id)) {
      throw new AppError(422, 'validation_failed', 'target_workspace_id must be a valid UUID or null.');
    }
    payload.target_workspace_id = body.target_workspace_id;
  }

  if (body.action_config !== undefined) {
    if (!body.action_config || typeof body.action_config !== 'object' || Array.isArray(body.action_config)) {
      throw new AppError(422, 'validation_failed', 'action_config must be a JSON object.');
    }
    payload.action_config = body.action_config;
  }

  return payload;
}

function validateRulePatch(body) {
  assertObjectBody(body);

  const updates = {};

  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || body.name.trim().length < 1 || body.name.trim().length > 120) {
      throw new AppError(422, 'validation_failed', 'name must be a string between 1 and 120 characters.');
    }
    updates.name = body.name.trim();
  }

  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !STATUSES.has(body.status)) {
      throw new AppError(422, 'validation_failed', 'status must be active or paused.');
    }
    updates.status = body.status;
  }

  if (body.action_config !== undefined) {
    if (!body.action_config || typeof body.action_config !== 'object' || Array.isArray(body.action_config)) {
      throw new AppError(422, 'validation_failed', 'action_config must be a JSON object.');
    }
    updates.action_config = body.action_config;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid rule field must be provided.');
  }

  return updates;
}

function validateRuleRun(body) {
  if (body === undefined || body === null) {
    return { dry_run: false };
  }
  assertObjectBody(body);

  const dryRun = body.dry_run === undefined ? false : Boolean(body.dry_run);
  const idempotencyKey = typeof body.idempotency_key === 'string' && body.idempotency_key.trim()
    ? body.idempotency_key.trim()
    : undefined;

  return { dry_run: dryRun, idempotency_key: idempotencyKey };
}

module.exports = {
  validateRuleCreate,
  validateRulePatch,
  validateRuleRun,
};
