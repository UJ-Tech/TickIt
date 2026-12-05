/**
 * Lightweight per-task permissions for the demo data.
 *
 * The API does not send task ACLs yet, so each task describes its relationship
 * with the signed-in user:
 *
 *   assigneeId  who owns the work ('me' when omitted)
 *   approverId  who has to approve it (when the task needs approval)
 *   access      'edit' (default) or 'view'
 *
 * The rules keep the swipe actions honest: you can edit work that is assigned
 * to you and not read-only, and you can approve a request only when you are the
 * approver and the request is not your own.
 */

export const CURRENT_USER = {
  id: 'me',
  name: 'Sam Rivera',
  initials: 'S',
};

export function permissionsForTask(task = {}) {
  const assigneeId = task.assigneeId ?? CURRENT_USER.id;
  const assignedToMe = assigneeId === CURRENT_USER.id;
  const needsApproval = Boolean(task.approverId);
  const isApprover = needsApproval && task.approverId === CURRENT_USER.id;
  const ownRequest = assignedToMe && isApprover;
  const readOnly = (task.access ?? 'edit') === 'view';

  const canEdit = assignedToMe && !readOnly;
  const canApprove = isApprover && !ownRequest;

  return {
    assignedToMe,
    needsApproval,
    isApprover,
    ownRequest,
    readOnly,
    canEdit,
    canApprove,
    approverName: task.approverName || null,
    editBlockedReason: canEdit
      ? null
      : blockedEditReason(task, readOnly, isApprover),
    approveBlockedReason: canApprove
      ? null
      : blockedApproveReason(task, ownRequest, isApprover),
  };
}

function blockedEditReason(task, readOnly, isApprover) {
  if (task.accessReason) return task.accessReason;
  if (readOnly) {
    return 'This task is read-only in its workspace. Ask a workspace admin for edit access.';
  }
  if (isApprover) {
    return 'You are the approver on this request, so the original stays read-only. Swipe left to approve it.';
  }
  return 'Only the person this task is assigned to can edit it.';
}

function blockedApproveReason(task, ownRequest, isApprover) {
  if (!task.approverId) {
    return 'This task does not need approval.';
  }
  if (ownRequest) {
    return 'You cannot approve your own request.';
  }
  if (!isApprover) {
    return task.approverName
      ? `Approval sits with ${task.approverName}.`
      : 'You are not the approver for this request.';
  }
  return 'Approval is not available right now.';
}

/** States consumed by SwipeableRow: hidden, locked, or ready. */
export function swipeActionsForTask(task) {
  const permissions = permissionsForTask(task);

  return {
    ...permissions,
    approveState: permissions.needsApproval
      ? permissions.canApprove
        ? 'ready'
        : 'locked'
      : 'hidden',
    editState: permissions.canEdit ? 'ready' : 'locked',
  };
}
