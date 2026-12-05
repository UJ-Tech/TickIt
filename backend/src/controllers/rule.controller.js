const ruleService = require('../services/rule.service');
const { validateRuleCreate, validateRulePatch, validateRuleRun } = require('../validators/rule.validator');

function createRuleController(service = ruleService) {
  async function list(req, res) {
    const rules = await service.listRules(req.supabase, req.params.workspaceId);
    res.status(200).json({ rules });
  }

  async function create(req, res) {
    const payload = validateRuleCreate(req.body);
    const rule = await service.createRule(req.supabase, req.params.workspaceId, req.user.id, payload);
    res.status(201).json({ rule });
  }

  async function patch(req, res) {
    const updates = validateRulePatch(req.body);
    const rule = await service.updateRule(req.supabase, req.params.workspaceId, req.params.ruleId, updates);
    res.status(200).json({ rule });
  }

  async function softDelete(req, res) {
    const result = await service.softDeleteRule(req.supabase, req.params.workspaceId, req.params.ruleId);
    res.status(200).json(result);
  }

  async function runs(req, res) {
    const items = await service.listRuleRuns(req.supabase, req.params.workspaceId, req.params.ruleId);
    res.status(200).json({ runs: items });
  }

  async function run(req, res) {
    const options = validateRuleRun(req.body);
    const result = await service.executeRule(
      req.supabase,
      req.params.workspaceId,
      req.params.ruleId,
      req.user.id,
      options
    );
    res.status(200).json(result);
  }

  return { list, create, patch, softDelete, runs, run };
}

module.exports = { createRuleController };
