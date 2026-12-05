const meService = require('../services/me.service');
const { validateProfilePatch, validatePreferencesPatch } = require('../validators/me.validator');

function createMeController(service = meService) {
  async function getProfile(req, res) {
    const profile = await service.getProfile(req.supabase, req.user.id);
    res.status(200).json({ profile });
  }

  async function patchProfile(req, res) {
    const updates = validateProfilePatch(req.body);
    const profile = await service.updateProfile(req.supabase, req.user.id, updates);
    res.status(200).json({ profile });
  }

  async function getPreferences(req, res) {
    const preferences = await service.getPreferences(req.supabase, req.user.id);
    res.status(200).json({ preferences });
  }

  async function patchPreferences(req, res) {
    const updates = validatePreferencesPatch(req.body);
    const preferences = await service.updatePreferences(req.supabase, req.user.id, updates);
    res.status(200).json({ preferences });
  }

  return {
    getProfile,
    patchProfile,
    getPreferences,
    patchPreferences,
  };
}

module.exports = { createMeController };

