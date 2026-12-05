const { AppError } = require('../middleware/errorHandler');

const ALLOWED_WORKSPACE_PATCH = new Set(['name', 'kind', 'icon', 'settings']);
const WORKSPACE_KINDS = new Set(['personal', 'team']);
const ALLOWED_SETTING_KEYS = new Set([
  'accent',
  'cadence',
  'beacon',
  'invites',
  'configured',
]);
const ACCENTS = new Set(['amber', 'coral', 'emerald', 'lavender', 'sky']);
const CADENCES = new Set(['25', '45', '50']);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function rejectUnknown(body, allowed) {
  const unknown = Object.keys(body).filter((key) => !allowed.has(key));
  if (unknown.length > 0) {
    throw new AppError(
      422,
      'validation_failed',
      `Unknown or protected fields are not allowed: ${unknown.join(', ')}.`
    );
  }
}

function validateSettings(settings, { requireOne = true } = {}) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new AppError(422, 'validation_failed', 'settings must be a JSON object.');
  }

  rejectUnknown(settings, ALLOWED_SETTING_KEYS);

  const updates = {};

  if (settings.accent !== undefined) {
    if (typeof settings.accent !== 'string' || !ACCENTS.has(settings.accent)) {
      throw new AppError(
        422,
        'validation_failed',
        'settings.accent must be one of: amber, coral, emerald, lavender, sky.'
      );
    }
    updates.accent = settings.accent;
  }

  if (settings.cadence !== undefined) {
    const cadence = String(settings.cadence);
    if (!CADENCES.has(cadence)) {
      throw new AppError(422, 'validation_failed', 'settings.cadence must be one of: 25, 45, 50.');
    }
    updates.cadence = cadence;
  }

  for (const flag of ['beacon', 'configured']) {
    if (settings[flag] !== undefined) {
      if (typeof settings[flag] !== 'boolean') {
        throw new AppError(422, 'validation_failed', `settings.${flag} must be a boolean.`);
      }
      updates[flag] = settings[flag];
    }
  }

  if (settings.invites !== undefined) {
    if (!Array.isArray(settings.invites)) {
      throw new AppError(422, 'validation_failed', 'settings.invites must be an array of strings.');
    }
    if (
      settings.invites.length > 50 ||
      settings.invites.some((invite) => typeof invite !== 'string' || invite.length > 120)
    ) {
      throw new AppError(
        422,
        'validation_failed',
        'settings.invites must contain at most 50 strings of 120 characters.'
      );
    }
    updates.invites = settings.invites.map((invite) => invite.trim()).filter(Boolean);
  }

  if (requireOne && Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid settings key must be provided.');
  }

  return updates;
}

function validateKind(kind) {
  if (typeof kind !== 'string' || !WORKSPACE_KINDS.has(kind)) {
    throw new AppError(422, 'validation_failed', 'kind must be one of: personal, team.');
  }
  return kind;
}

function validateName(name) {
  if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 80) {
    throw new AppError(422, 'validation_failed', 'name must be a string between 1 and 80 characters.');
  }
  return name.trim();
}

function validateIcon(icon) {
  if (icon !== null && (typeof icon !== 'string' || icon.length > 64)) {
    throw new AppError(422, 'validation_failed', 'icon must be a string of at most 64 characters or null.');
  }
  return icon;
}

function validateWorkspaceCreate(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_WORKSPACE_PATCH);

  const payload = { name: validateName(body.name) };

  if (body.kind !== undefined) payload.kind = validateKind(body.kind);
  if (body.icon !== undefined) payload.icon = validateIcon(body.icon);
  if (body.settings !== undefined) {
    payload.settings = validateSettings(body.settings, { requireOne: false });
  }

  return payload;
}

function validateWorkspacePatch(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_WORKSPACE_PATCH);

  const updates = {};

  if (body.name !== undefined) updates.name = validateName(body.name);
  if (body.kind !== undefined) updates.kind = validateKind(body.kind);
  if (body.icon !== undefined) updates.icon = validateIcon(body.icon);

  if (body.settings !== undefined) {
    updates.settings = validateSettings(body.settings);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid workspace field must be provided.');
  }

  return updates;
}

module.exports = { validateWorkspaceCreate, validateWorkspacePatch };
