const { AppError } = require('../middleware/errorHandler');

const ALLOWED_PROFILE_FIELDS = new Set([
  'name',
  'job_title',
  'avatar_url',
  'time_zone',
  'locale',
]);
const ALLOWED_PREFERENCES_FIELDS = new Set([
  'theme',
  'push_enabled',
  'quiet_hours',
  'analytics_consent',
  'offline_sync_enabled',
  'focus_cadence_minutes',
  'daily_focus_minutes_goal',
]);

const ALLOWED_THEMES = new Set(['system', 'light', 'dark']);
const ALLOWED_CADENCES = new Set([25, 45, 50]);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function rejectUnknownFields(body, allowedSet) {
  const unknown = Object.keys(body).filter((key) => !allowedSet.has(key));
  if (unknown.length > 0) {
    throw new AppError(
      422,
      'validation_failed',
      `Unknown or protected fields are not allowed: ${unknown.join(', ')}.`
    );
  }
}

function validateProfilePatch(body) {
  assertObjectBody(body);
  rejectUnknownFields(body, ALLOWED_PROFILE_FIELDS);

  const updates = {};

  if (body.name !== undefined) {
    if (body.name !== null && (typeof body.name !== 'string' || body.name.length > 80)) {
      throw new AppError(422, 'validation_failed', 'name must be a string of at most 80 characters or null.');
    }
    updates.name = body.name === null ? null : body.name.trim();
  }

  if (body.job_title !== undefined) {
    if (
      body.job_title !== null &&
      (typeof body.job_title !== 'string' || body.job_title.length > 80)
    ) {
      throw new AppError(
        422,
        'validation_failed',
        'job_title must be a string of at most 80 characters or null.',
      );
    }
    updates.job_title = body.job_title === null ? null : body.job_title.trim() || null;
  }

  if (body.avatar_url !== undefined) {
    if (body.avatar_url !== null && typeof body.avatar_url !== 'string') {
      throw new AppError(422, 'validation_failed', 'avatar_url must be a string or null.');
    }
    updates.avatar_url = body.avatar_url;
  }

  if (body.time_zone !== undefined) {
    if (typeof body.time_zone !== 'string' || body.time_zone.trim() === '') {
      throw new AppError(422, 'validation_failed', 'time_zone must be a non-empty string.');
    }
    updates.time_zone = body.time_zone.trim();
  }

  if (body.locale !== undefined) {
    if (typeof body.locale !== 'string' || body.locale.trim() === '') {
      throw new AppError(422, 'validation_failed', 'locale must be a non-empty string.');
    }
    updates.locale = body.locale.trim();
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid profile field must be provided.');
  }

  return updates;
}

function validatePreferencesPatch(body) {
  assertObjectBody(body);
  rejectUnknownFields(body, ALLOWED_PREFERENCES_FIELDS);

  const updates = {};

  if (body.theme !== undefined) {
    if (typeof body.theme !== 'string' || !ALLOWED_THEMES.has(body.theme)) {
      throw new AppError(422, 'validation_failed', 'theme must be one of: system, light, dark.');
    }
    updates.theme = body.theme;
  }

  for (const boolField of ['push_enabled', 'analytics_consent', 'offline_sync_enabled']) {
    if (body[boolField] !== undefined) {
      if (typeof body[boolField] !== 'boolean') {
        throw new AppError(422, 'validation_failed', `${boolField} must be a boolean.`);
      }
      updates[boolField] = body[boolField];
    }
  }

  if (body.quiet_hours !== undefined) {
    if (body.quiet_hours !== null && (typeof body.quiet_hours !== 'object' || Array.isArray(body.quiet_hours))) {
      throw new AppError(422, 'validation_failed', 'quiet_hours must be a JSON object or null.');
    }
    updates.quiet_hours = body.quiet_hours;
  }

  if (body.focus_cadence_minutes !== undefined) {
    if (
      typeof body.focus_cadence_minutes !== 'number' ||
      !Number.isInteger(body.focus_cadence_minutes) ||
      !ALLOWED_CADENCES.has(body.focus_cadence_minutes)
    ) {
      throw new AppError(422, 'validation_failed', 'focus_cadence_minutes must be one of: 25, 45, 50.');
    }
    updates.focus_cadence_minutes = body.focus_cadence_minutes;
  }

  if (body.daily_focus_minutes_goal !== undefined) {
    if (
      typeof body.daily_focus_minutes_goal !== 'number' ||
      !Number.isInteger(body.daily_focus_minutes_goal) ||
      body.daily_focus_minutes_goal < 5 ||
      body.daily_focus_minutes_goal > 480
    ) {
      throw new AppError(
        422,
        'validation_failed',
        'daily_focus_minutes_goal must be a whole number between 5 and 480.',
      );
    }
    updates.daily_focus_minutes_goal = body.daily_focus_minutes_goal;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid preferences field must be provided.');
  }

  return updates;
}

module.exports = {
  validateProfilePatch,
  validatePreferencesPatch,
};

