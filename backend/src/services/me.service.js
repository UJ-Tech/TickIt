const { AppError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

const PROFILE_COLUMNS =
  'id, name, job_title, email, avatar_url, time_zone, locale, deletion_requested_at, deletion_scheduled_for, created_at, updated_at';
const PREFERENCES_COLUMNS =
  'user_id, theme, push_enabled, quiet_hours, analytics_consent, offline_sync_enabled, focus_cadence_minutes, daily_focus_minutes_goal, updated_at';

async function getProfile(userClient, userId) {
  const { data, error } = await userClient
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) {
    logger.warn('Failed to fetch profile', { code: error.code });
    throw new AppError(500, 'internal_error', 'Unable to fetch profile.');
  }

  if (!data) {
    throw new AppError(404, 'not_found', 'Profile not found.');
  }

  return data;
}

async function updateProfile(userClient, userId, updates) {
  const { data, error } = await userClient
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .is('deleted_at', null)
    .select(PROFILE_COLUMNS)
    .maybeSingle();

  if (error) {
    logger.warn('Failed to update profile', { code: error.code });
    throw new AppError(400, 'update_failed', 'Unable to update profile.');
  }

  if (!data) {
    throw new AppError(404, 'not_found', 'Profile not found.');
  }

  return data;
}

async function getPreferences(userClient, userId) {
  const { data, error } = await userClient
    .from('user_preferences')
    .select(PREFERENCES_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    logger.warn('Failed to fetch preferences', { code: error.code });
    throw new AppError(500, 'internal_error', 'Unable to fetch preferences.');
  }

  if (!data) {
    throw new AppError(404, 'not_found', 'Preferences not found.');
  }

  return data;
}

async function updatePreferences(userClient, userId, updates) {
  const { data, error } = await userClient
    .from('user_preferences')
    .update(updates)
    .eq('user_id', userId)
    .select(PREFERENCES_COLUMNS)
    .maybeSingle();

  if (error) {
    logger.warn('Failed to update preferences', { code: error.code });
    throw new AppError(400, 'update_failed', 'Unable to update preferences.');
  }

  if (!data) {
    throw new AppError(404, 'not_found', 'Preferences not found.');
  }

  return data;
}

module.exports = {
  getProfile,
  updateProfile,
  getPreferences,
  updatePreferences,
};

