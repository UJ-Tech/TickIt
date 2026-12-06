const { AppError } = require('../middleware/errorHandler');
const { mapDbError } = require('./db.service');

const TABLE_BY_ENTITY = {
  task: 'tasks',
  note: 'notes',
  board: 'boards',
  board_column: 'board_columns',
  note_checklist: 'note_checklists',
  approval: 'approvals',
  task_comment: 'task_comments',
};

const WRITABLE_FIELDS = {
  task: ['title', 'description', 'status', 'priority', 'kind', 'duration_minutes', 'metadata', 'due_at', 'position', 'board_id', 'column_id', 'assigned_to', 'approver_id', 'access'],
  note: ['title', 'content'],
  board: ['title', 'description', 'kind'],
  board_column: ['board_id', 'title', 'position'],
  note_checklist: ['note_id', 'label', 'checked', 'position', 'linked_task_id'],
  approval: ['target_type', 'target_id', 'approver_id', 'status', 'note', 'decided_by', 'decided_at'],
  task_comment: ['task_id', 'parent_comment_id', 'content'],
};

const APPROVAL_DECISIONS = new Set(['approved', 'rejected']);

/**
 * Approvals are a state machine, not a mutable status field. A queued offline
 * write may only create a pending request or decide one that is still pending;
 * re-deciding an approval is refused instead of silently rewriting history.
 */
function approvalFields(current, payload, userId) {
  const fields = pickWritableFields('approval', payload);

  if (!current) {
    if (fields.status !== undefined && fields.status !== 'pending') {
      throw new AppError(422, 'validation_failed', 'A new approval must start as pending.');
    }
    fields.status = 'pending';
    delete fields.decided_by;
    delete fields.decided_at;
    return fields;
  }

  if (fields.status === undefined) return fields;

  if (current.status !== 'pending') {
    throw new AppError(409, 'approval_already_decided', 'This approval has already been decided.');
  }

  if (!APPROVAL_DECISIONS.has(fields.status)) {
    throw new AppError(422, 'validation_failed', 'status must be approved or rejected.');
  }

  fields.decided_by = userId;
  fields.decided_at = fields.decided_at || new Date().toISOString();
  return fields;
}

function pickWritableFields(entityType, payload) {
  const allowed = WRITABLE_FIELDS[entityType] || [];
  const picked = {};
  for (const key of allowed) {
    if (payload[key] !== undefined) {
      picked[key] = payload[key];
    }
  }
  return picked;
}

async function recordAudit(userClient, workspaceId, actorId, action, entityType, entityId, metadata = {}) {
  const { error } = await userClient.from('audit_logs').insert({
    workspace_id: workspaceId,
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
  if (error) {
    throw mapDbError(error, 'Unable to record audit log.');
  }
}

// Entity writes are captured by database triggers (`record_sync_change`), so
// the REST API and offline sync share one change feed. Nothing here needs to
// append to `sync_changes` manually.
async function recordSyncOperation(userClient, workspaceId, userId, op, status, resultPayload) {
  const { error } = await userClient.from('sync_operations').insert({
    workspace_id: workspaceId,
    user_id: userId,
    idempotency_key: op.idempotency_key,
    entity_type: op.entity_type,
    entity_id: resultPayload.entity?.id || op.entity_id || null,
    operation: op.operation,
    status,
    result_payload: resultPayload,
  });
  if (error) throw mapDbError(error, 'Unable to record sync operation.');
}

async function pushOneOperation(userClient, workspaceId, userId, op) {
  const { data: existingOp, error: opLookupErr } = await userClient
    .from('sync_operations')
    .select('id, status, result_payload')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .eq('idempotency_key', op.idempotency_key)
    .maybeSingle();

  if (opLookupErr) throw mapDbError(opLookupErr, 'Unable to check idempotency key.', 'internal_error');
  if (existingOp) {
    return {
      idempotency_key: op.idempotency_key,
      deduplicated: true,
      ...existingOp.result_payload,
    };
  }

  const table = TABLE_BY_ENTITY[op.entity_type];

  if (op.operation === 'delete') {
    const { data: deleted, error: delErr } = await userClient
      .from(table)
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', op.entity_id)
      .eq('workspace_id', workspaceId)
      .is('deleted_at', null)
      .select('id, version')
      .maybeSingle();

    if (delErr) throw mapDbError(delErr, 'Unable to apply delete operation.');

    await recordAudit(userClient, workspaceId, userId, `${op.entity_type}.deleted`, op.entity_type, op.entity_id, { via: 'sync' });

    const result = { status: 'applied', entity_type: op.entity_type, entity_id: op.entity_id, version: deleted?.version || 1 };
    await recordSyncOperation(userClient, workspaceId, userId, op, 'applied', result);
    return { idempotency_key: op.idempotency_key, ...result };
  }

  // Upsert: check for existing record and potential version conflict
  let current = null;
  if (op.entity_id) {
    const { data, error } = await userClient
      .from(table)
      .select('*')
      .eq('id', op.entity_id)
      .eq('workspace_id', workspaceId)
      .is('deleted_at', null)
      .maybeSingle();

    if (error) throw mapDbError(error, 'Unable to fetch target entity.', 'internal_error');
    current = data;
  }

  if (current && op.base_version !== undefined && current.version !== op.base_version) {
    const { data: conflict, error: conflictErr } = await userClient
      .from('conflicts')
      .insert({
        workspace_id: workspaceId,
        entity_type: op.entity_type,
        entity_id: current.id,
        base_version: op.base_version,
        server_version: current.version,
        client_payload: op.payload,
        server_payload: current,
        created_by: userId,
      })
      .select('*')
      .single();

    if (conflictErr) throw mapDbError(conflictErr, 'Unable to record sync conflict.');

    const result = { status: 'conflict', conflict };
    await recordSyncOperation(userClient, workspaceId, userId, op, 'conflict', result);
    return { idempotency_key: op.idempotency_key, ...result };
  }

  const fields =
    op.entity_type === 'approval'
      ? approvalFields(current, op.payload, userId)
      : pickWritableFields(op.entity_type, op.payload);
  let saved;

  if (current) {
    const { data, error } = await userClient
      .from(table)
      .update(fields)
      .eq('id', current.id)
      .eq('workspace_id', workspaceId)
      .is('deleted_at', null)
      .select('*')
      .single();

    if (error) throw mapDbError(error, 'Unable to update entity during sync.');
    saved = data;
  } else {
    const insertBody = {
      workspace_id: workspaceId,
      created_by: userId,
      ...(op.entity_id ? { id: op.entity_id } : {}),
      ...fields,
    };
    const { data, error } = await userClient
      .from(table)
      .insert(insertBody)
      .select('*')
      .single();

    if (error) throw mapDbError(error, 'Unable to create entity during sync.');
    saved = data;
  }

  await recordAudit(
    userClient,
    workspaceId,
    userId,
    current ? `${op.entity_type}.updated` : `${op.entity_type}.created`,
    op.entity_type,
    saved.id,
    { via: 'sync', version: saved.version || 1 }
  );

  const result = { status: 'applied', entity_type: op.entity_type, entity: saved };
  await recordSyncOperation(userClient, workspaceId, userId, op, 'applied', result);
  return { idempotency_key: op.idempotency_key, ...result };
}

async function pushChanges(userClient, workspaceId, userId, operations) {
  const results = [];
  for (const op of operations) {
    results.push(await pushOneOperation(userClient, workspaceId, userId, op));
  }
  return results;
}

async function pullChanges(userClient, workspaceId, { cursor = 0, limit = 100 } = {}) {
  const { data, error } = await userClient
    .from('sync_changes')
    .select('seq, workspace_id, entity_type, entity_id, operation, version, payload, actor_id, created_at')
    .eq('workspace_id', workspaceId)
    .gt('seq', cursor)
    .order('seq', { ascending: true })
    .limit(limit + 1);

  if (error) throw mapDbError(error, 'Unable to pull sync changes.', 'internal_error');

  const rows = data || [];
  const hasMore = rows.length > limit;
  const changes = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = changes.length > 0 ? changes[changes.length - 1].seq : cursor;

  return { changes, nextCursor, hasMore };
}

async function listConflicts(userClient, workspaceId, { status = 'open' } = {}) {
  let query = userClient
    .from('conflicts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw mapDbError(error, 'Unable to list conflicts.', 'internal_error');
  return data || [];
}

async function resolveConflict(userClient, workspaceId, conflictId, userId, { resolution, merged_payload }) {
  const { data: conflict, error: fetchErr } = await userClient
    .from('conflicts')
    .select('*')
    .eq('id', conflictId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (fetchErr) throw mapDbError(fetchErr, 'Unable to fetch conflict.', 'internal_error');
  if (!conflict) throw new AppError(404, 'not_found', 'Conflict not found.');
  if (conflict.status === 'resolved') {
    throw new AppError(409, 'conflict', 'Conflict has already been resolved.');
  }

  const table = TABLE_BY_ENTITY[conflict.entity_type];
  let entity = null;

  if (resolution === 'keep_mine') {
    const fields = pickWritableFields(conflict.entity_type, merged_payload || conflict.client_payload || {});
    const { data, error } = await userClient
      .from(table)
      .update(fields)
      .eq('id', conflict.entity_id)
      .eq('workspace_id', workspaceId)
      .is('deleted_at', null)
      .select('*')
      .single();

    if (error) throw mapDbError(error, 'Unable to apply client version.');
    entity = data;
  } else if (resolution === 'keep_both') {
    const fields = pickWritableFields(conflict.entity_type, merged_payload || conflict.client_payload || {});
    const { data, error } = await userClient
      .from(table)
      .insert({
        workspace_id: workspaceId,
        created_by: userId,
        ...fields,
      })
      .select('*')
      .single();

    if (error) throw mapDbError(error, 'Unable to create duplicate copy.');
    entity = data;
  }

  const { data: resolved, error: resolveErr } = await userClient
    .from('conflicts')
    .update({
      status: 'resolved',
      resolution,
      resolved_by: userId,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', conflictId)
    .eq('workspace_id', workspaceId)
    .select('*')
    .single();

  if (resolveErr) throw mapDbError(resolveErr, 'Unable to mark conflict resolved.');

  await recordAudit(userClient, workspaceId, userId, 'conflict.resolved', conflict.entity_type, conflict.entity_id, {
    conflict_id: conflictId,
    resolution,
  });

  return { conflict: resolved, ...(entity ? { entity } : {}) };
}

async function listAuditLogs(userClient, workspaceId, { limit = 50 } = {}) {
  const { data, error } = await userClient
    .from('audit_logs')
    .select('id, workspace_id, actor_id, action, entity_type, entity_id, metadata, created_at')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw mapDbError(error, 'Unable to list audit logs.', 'internal_error');
  return data || [];
}

module.exports = {
  pushChanges,
  pullChanges,
  listConflicts,
  resolveConflict,
  listAuditLogs,
};
