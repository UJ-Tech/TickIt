import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { fetchApprovals } from '../api/client';
import { getAccessToken } from '../api/session';
import { uuidv4 } from '../utils/ids';
import {
  enqueueSyncOperation,
  getSyncSnapshot,
  registerSyncEntityHandlers,
  scheduleSync,
} from './sync';
import { getWorkspaceSnapshot } from './workspace';

/**
 * Approvals store.
 *
 * Approvals have no field-level merge story: a decision is the whole point. The
 * rule is state precedence — once an approval is approved or rejected, a stale
 * "pending" copy from another device never overwrites it. Between two decided
 * copies the higher server version wins.
 */
const CACHE_KEY = 'tickit.approvals.v1';

const DEFAULT_STATE = {
  ready: false,
  approvals: [],
  workspaceId: null,
  lastSyncedAt: null,
};

let state = { ...DEFAULT_STATE };
const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getApprovalsSnapshot() {
  return state;
}

export function useApprovals() {
  return useSyncExternalStore(subscribe, getApprovalsSnapshot, getApprovalsSnapshot);
}

async function readCache(workspaceId) {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw);
    if (stored?.workspaceId !== workspaceId || !Array.isArray(stored.approvals)) {
      return null;
    }
    return stored.approvals;
  } catch {
    return null;
  }
}

function saveCache(workspaceId, approvals) {
  if (!workspaceId) return;
  AsyncStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ workspaceId, approvals }),
  ).catch(() => {});
}

function mergeApproval(existing, incoming) {
  if (!existing) return incoming;

  const existingDecided = existing.status && existing.status !== 'pending';
  const incomingDecided = incoming.status && incoming.status !== 'pending';

  if (existingDecided && !incomingDecided) return existing;
  if (!existingDecided && incomingDecided) return { ...existing, ...incoming };

  const existingVersion = existing.version ?? 1;
  const incomingVersion = incoming.version ?? 1;
  return incomingVersion >= existingVersion
    ? { ...existing, ...incoming }
    : existing;
}

export function resetApprovals() {
  state = { ...DEFAULT_STATE };
  emit();
  AsyncStorage.removeItem(CACHE_KEY).catch(() => {});
}

export function upsertLocalApproval(approval) {
  if (!approval?.id) return state;

  const existing = state.approvals.find((item) => item.id === approval.id);
  const merged = mergeApproval(existing, approval);
  const approvals = existing
    ? state.approvals.map((item) => (item.id === approval.id ? merged : item))
    : [merged, ...state.approvals];

  setState({ approvals });
  saveCache(state.workspaceId, approvals);
  return state;
}

let hydrating = null;

export function hydrateApprovals({ force = false } = {}) {
  if (hydrating && !force) return hydrating;

  const workspace = getWorkspaceSnapshot();
  const workspaceId = workspace.id;

  if (!workspaceId || !getAccessToken()) {
    setState({ ...DEFAULT_STATE, ready: true });
    return Promise.resolve(state);
  }

  // Switching workspace must refetch: a cached list belongs to the old one.
  if (state.ready && state.workspaceId === workspaceId && !force) {
    return Promise.resolve(state);
  }

  hydrating = (async () => {
    const cached = await readCache(workspaceId);
    if (cached) {
      setState({ approvals: cached, ready: true, workspaceId });
    }

    try {
      const data = await fetchApprovals(workspaceId);
      const fetched = Array.isArray(data?.approvals) ? data.approvals : [];
      const pending = new Set(
        getSyncSnapshot().outbox
          .filter(
            (operation) =>
              operation.workspaceId === workspaceId &&
              operation.entityType === 'approval',
          )
          .map((operation) => operation.entityId),
      );

      let approvals = fetched;
      for (const local of cached || []) {
        if (!pending.has(local.id)) continue;
        const existing = approvals.find((item) => item.id === local.id);
        approvals = existing
          ? approvals.map((item) =>
              item.id === local.id ? mergeApproval(item, local) : item,
            )
          : [local, ...approvals];
      }

      setState({
        approvals,
        ready: true,
        workspaceId,
        lastSyncedAt: Date.now(),
      });
      saveCache(workspaceId, approvals);
    } catch {
      setState({ ready: true, workspaceId });
    }

    return state;
  })().finally(() => {
    hydrating = null;
  });

  return hydrating;
}

export function applyRemoteChanges(workspaceId, changes) {
  if (!workspaceId) return state;
  if (state.workspaceId && state.workspaceId !== workspaceId) return state;
  if (!Array.isArray(changes) || changes.length === 0) return state;

  const pending = new Set(
    getSyncSnapshot().outbox
      .filter(
        (operation) =>
          operation.workspaceId === workspaceId &&
          operation.entityType === 'approval',
      )
      .map((operation) => operation.entityId),
  );

  let approvals = state.approvals;
  let changed = false;

  for (const change of changes) {
    if (change?.entity_type !== 'approval' || !change.entity_id) continue;

    const id = change.entity_id;

    if (change.operation === 'delete') {
      const remaining = approvals.filter((item) => item.id !== id);
      if (remaining.length !== approvals.length) {
        approvals = remaining;
        changed = true;
      }
      continue;
    }

    const payload = change.payload;
    if (!payload || payload.id !== id || pending.has(id)) continue;

    const existing = approvals.find((item) => item.id === id);
    const merged = mergeApproval(existing, payload);
    approvals = existing
      ? approvals.map((item) => (item.id === id ? merged : item))
      : [merged, ...approvals];
    changed = true;
  }

  if (!changed) return state;

  setState({
    approvals,
    workspaceId: state.workspaceId || workspaceId,
  });
  saveCache(state.workspaceId || workspaceId, approvals);
  return state;
}

/* ------------------------------------------------------------- Local writes */

function queueApprovalChange(entityId, payload, baseVersion) {
  const workspaceId = state.workspaceId || getWorkspaceSnapshot().id;
  if (!workspaceId) return null;

  const entry = enqueueSyncOperation({
    workspaceId,
    entityType: 'approval',
    entityId,
    operation: 'upsert',
    ...(baseVersion ? { baseVersion } : null),
    payload,
  });
  scheduleSync();
  return entry;
}

/** Ask for review of a note or task. Always starts pending. */
export function requestApproval({
  targetType,
  targetId,
  note = null,
  approverId = null,
} = {}) {
  const workspace = getWorkspaceSnapshot();

  if (!workspace.id || !targetId || !targetType) {
    return Promise.resolve({ ok: false, message: 'No active workspace.' });
  }

  if (state.workspaceId !== workspace.id) {
    setState({ workspaceId: workspace.id });
  }

  const approval = {
    id: uuidv4(),
    workspace_id: workspace.id,
    target_type: targetType,
    target_id: targetId,
    approver_id: approverId,
    status: 'pending',
    note,
    version: 1,
  };

  upsertLocalApproval(approval);

  if (!getAccessToken()) {
    return Promise.resolve({ ok: true, approval, queued: true });
  }

  queueApprovalChange(approval.id, {
    target_type: targetType,
    target_id: targetId,
    ...(approverId ? { approver_id: approverId } : null),
    ...(note ? { note } : null),
    status: 'pending',
  });

  return Promise.resolve({ ok: true, approval });
}

/** Decide a pending approval. A decided approval never changes again. */
export function decideApprovalLocal(approvalId, status) {
  const approval = state.approvals.find((item) => item.id === approvalId);
  if (!approval) return Promise.resolve({ ok: false, message: 'Approval not found.' });

  if (status !== 'approved' && status !== 'rejected') {
    return Promise.resolve({ ok: false, message: 'status must be approved or rejected.' });
  }

  if (approval.status !== 'pending') {
    return Promise.resolve({
      ok: false,
      message: 'This approval has already been decided.',
    });
  }

  const updated = {
    ...approval,
    status,
    decided_at: new Date().toISOString(),
  };

  upsertLocalApproval(updated);

  if (!getAccessToken()) {
    return Promise.resolve({ ok: true, approval: updated, queued: true });
  }

  queueApprovalChange(approvalId, { status }, approval.version);
  return Promise.resolve({ ok: true, approval: updated });
}

registerSyncEntityHandlers('approval', { applyRemoteChanges });
