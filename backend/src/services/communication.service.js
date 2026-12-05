const { AppError } = require('../middleware/errorHandler');
const { mapDbError } = require('./db.service');

const DEVICE_COLS = 'id, user_id, push_token, platform, device_name, last_seen_at, created_at';
const CHANNEL_COLS = 'id, workspace_id, name, kind, description, created_by, created_at, updated_at';
const MESSAGE_COLS = 'id, workspace_id, channel_id, user_id, parent_message_id, body, linked_task_id, linked_note_id, created_at, updated_at';
const NOTIFICATION_COLS = 'id, user_id, workspace_id, kind, title, body, target_route, target_id, read_at, created_at';

async function registerDevice(userClient, userId, payload) {
  const { data, error } = await userClient
    .from('devices')
    .upsert(
      {
        user_id: userId,
        push_token: payload.push_token,
        platform: payload.platform,
        device_name: payload.device_name ?? null,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,push_token' }
    )
    .select(DEVICE_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to register device.');
  return data;
}

async function removeDevice(userClient, userId, deviceId) {
  const { data, error } = await userClient
    .from('devices')
    .delete()
    .eq('id', deviceId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to remove device.');
  if (!data) throw new AppError(404, 'not_found', 'Device not found.');
  return { deleted: true, id: deviceId };
}

async function listNotifications(userClient, userId, { unreadOnly = false, limit = 50 } = {}) {
  let query = userClient
    .from('notifications')
    .select(NOTIFICATION_COLS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (unreadOnly) {
    query = query.is('read_at', null);
  }

  const { data, error } = await query;
  if (error) throw mapDbError(error, 'Unable to list notifications.', 'internal_error');
  return data || [];
}

async function markNotificationRead(userClient, userId, notificationId) {
  const { data, error } = await userClient
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('user_id', userId)
    .select(NOTIFICATION_COLS)
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to mark notification read.');
  if (!data) throw new AppError(404, 'not_found', 'Notification not found.');
  return data;
}

async function markAllNotificationsRead(userClient, userId) {
  const { error } = await userClient
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);

  if (error) throw mapDbError(error, 'Unable to mark notifications read.');
  return { ok: true };
}

async function ensureChannelInWorkspace(userClient, workspaceId, channelId) {
  const { data, error } = await userClient
    .from('channels')
    .select('id, workspace_id')
    .eq('id', channelId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to validate channel.');
  if (!data) throw new AppError(404, 'not_found', 'Channel not found.');
  return data;
}

async function listChannels(userClient, workspaceId) {
  const { data, error } = await userClient
    .from('channels')
    .select(CHANNEL_COLS)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });

  if (error) throw mapDbError(error, 'Unable to list channels.', 'internal_error');
  return data || [];
}

async function createChannel(userClient, workspaceId, userId, payload) {
  const { data, error } = await userClient
    .from('channels')
    .insert({ workspace_id: workspaceId, created_by: userId, ...payload })
    .select(CHANNEL_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to create channel.');
  return data;
}

async function listMessages(userClient, workspaceId, channelId, { limit = 50 } = {}) {
  await ensureChannelInWorkspace(userClient, workspaceId, channelId);

  const { data, error } = await userClient
    .from('messages')
    .select(MESSAGE_COLS)
    .eq('workspace_id', workspaceId)
    .eq('channel_id', channelId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) throw mapDbError(error, 'Unable to list messages.', 'internal_error');
  return data || [];
}

async function createMessage(userClient, workspaceId, channelId, userId, payload) {
  await ensureChannelInWorkspace(userClient, workspaceId, channelId);

  const { data, error } = await userClient
    .from('messages')
    .insert({
      workspace_id: workspaceId,
      channel_id: channelId,
      user_id: userId,
      ...payload,
    })
    .select(MESSAGE_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to post message.');
  return data;
}

module.exports = {
  registerDevice,
  removeDevice,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  listChannels,
  createChannel,
  listMessages,
  createMessage,
};
