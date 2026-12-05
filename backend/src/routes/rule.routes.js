const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createRuleRouter({ ruleController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const admin = requireWorkspaceRole(['owner', 'admin']);
  const ruleUuid = requireUuidParam('ruleId', 'invalid_rule_id', 'Invalid rule ID format.');

  router.use(authenticate);
  router.get('/', member, asyncHandler(ruleController.list));
  router.post('/', member, admin, asyncHandler(ruleController.create));
  router.patch('/:ruleId', ruleUuid, member, admin, asyncHandler(ruleController.patch));
  router.delete('/:ruleId', ruleUuid, member, admin, asyncHandler(ruleController.softDelete));
  router.get('/:ruleId/runs', ruleUuid, member, asyncHandler(ruleController.runs));
  router.post('/:ruleId/run', ruleUuid, member, writer, asyncHandler(ruleController.run));

  return router;
}

module.exports = { createRuleRouter };
