const { AppError } = require('../middleware/errorHandler');
const { mapDbError } = require('./db.service');

const RULE_COLS = 'id, workspace_id, target_workspace_id, name, trigger_event, action_type, action_config, status, created_by, created_at, updated_at';
const RUN_COLS = 'id, rule_id, workspace_id, status, idempotency_key, summary, metadata, created_by, created_at';

async function listRules(userClient, workspaceId) {
  const { data, error } = await userClient
    .from('rules')
    .select(RULE_COLS)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) throw mapDbError(error, 'Unable to list rules.', 'internal_error');
  return data || [];
}

async function createRule(userClient, workspaceId, userId, payload) {
  const { data, error } = await userClient
    .from('rules')
    .insert({
      workspace_id: workspaceId,
      created_by: userId,
      ...payload,
    })
    .select(RULE_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to create rule.');
  return data;
}

async function updateRule(userClient, workspaceId, ruleId, updates) {
  const { data, error } = await userClient
    .from('rules')
    .update(updates)
    .eq('id', ruleId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select(RULE_COLS)
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to update rule.');
  if (!data) throw new AppError(404, 'not_found', 'Rule not found.');
  return data;
}

async function softDeleteRule(userClient, workspaceId, ruleId) {
  const { data, error } = await userClient
    .from('rules')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', ruleId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to delete rule.');
  if (!data) throw new AppError(404, 'not_found', 'Rule not found.');
  return { deleted: true, id: ruleId };
}

async function listRuleRuns(userClient, workspaceId, ruleId) {
  const { data, error } = await userClient
    .from('rule_runs')
    .select(RUN_COLS)
    .eq('workspace_id', workspaceId)
    .eq('rule_id', ruleId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw mapDbError(error, 'Unable to list rule runs.', 'internal_error');
  return data || [];
}

async function executeRule(userClient, workspaceId, ruleId, userId, { dry_run = false, idempotency_key } = {}) {
  const { data: rule, error: fetchErr } = await userClient
    .from('rules')
    .select(RULE_COLS)
    .eq('id', ruleId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();

  if (fetchErr) throw mapDbError(fetchErr, 'Unable to fetch rule.', 'internal_error');
  if (!rule) throw new AppError(404, 'not_found', 'Rule not found.');

  if (rule.status === 'paused' && !dry_run) {
    throw new AppError(409, 'rule_paused', 'Paused rules cannot run until resumed.');
  }

  if (idempotency_key) {
    const { data: existingRun } = await userClient
      .from('rule_runs')
      .select(RUN_COLS)
      .eq('rule_id', ruleId)
      .eq('idempotency_key', idempotency_key)
      .maybeSingle();

    if (existingRun) {
      return { run: existingRun, deduplicated: true };
    }
  }

  const targetWorkspaceId = rule.target_workspace_id || workspaceId;
  let summary = `Dry run: ${rule.action_type} on workspace ${targetWorkspaceId}`;
  const metadata = { target_workspace_id: targetWorkspaceId, action_type: rule.action_type };

  if (!dry_run && rule.action_type === 'create_task') {
    const title = (rule.action_config?.title && String(rule.action_config.title).trim()) || `Follow-up: ${rule.name}`;
    const { data: createdTask, error: taskErr } = await userClient
      .from('tasks')
      .insert({
        workspace_id: targetWorkspaceId,
        created_by: userId,
        title,
        status: 'todo',
        priority: rule.action_config?.priority || 'medium',
      })
      .select('id, title')
      .single();

    if (taskErr) throw mapDbError(taskErr, 'Rule failed to create follow-up task.');
    metadata.created_task_id = createdTask.id;
    summary = `Created task "${createdTask.title}" in target workspace`;
  }

  const { data: run, error: runErr } = await userClient
    .from('rule_runs')
    .insert({
      rule_id: ruleId,
      workspace_id: workspaceId,
      status: dry_run ? 'dry_run' : 'succeeded',
      idempotency_key: idempotency_key || null,
      summary,
      metadata,
      created_by: userId,
    })
    .select(RUN_COLS)
    .single();

  if (runErr) throw mapDbError(runErr, 'Unable to record rule run.');
  return { run };
}

module.exports = {
  listRules,
  createRule,
  updateRule,
  softDeleteRule,
  listRuleRuns,
  executeRule,
};
