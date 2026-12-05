const communicationService = require('../services/communication.service');
const {
  validateDeviceRegister,
  validateChannelCreate,
  validateMessageCreate,
} = require('../validators/communication.validator');

function createCommunicationController(service = communicationService) {
  async function registerDevice(req, res) {
    const payload = validateDeviceRegister(req.body);
    const device = await service.registerDevice(req.supabase, req.user.id, payload);
    res.status(201).json({ device });
  }

  async function removeDevice(req, res) {
    const result = await service.removeDevice(req.supabase, req.user.id, req.params.deviceId);
    res.status(200).json(result);
  }

  async function listNotifications(req, res) {
    const unreadOnly = req.query?.unread === 'true';
    const notifications = await service.listNotifications(req.supabase, req.user.id, { unreadOnly });
    res.status(200).json({ notifications });
  }

  async function markNotificationRead(req, res) {
    const notification = await service.markNotificationRead(req.supabase, req.user.id, req.params.notificationId);
    res.status(200).json({ notification });
  }

  async function markAllNotificationsRead(req, res) {
    const result = await service.markAllNotificationsRead(req.supabase, req.user.id);
    res.status(200).json(result);
  }

  async function listChannels(req, res) {
    const channels = await service.listChannels(req.supabase, req.params.workspaceId);
    res.status(200).json({ channels });
  }

  async function createChannel(req, res) {
    const payload = validateChannelCreate(req.body);
    const channel = await service.createChannel(req.supabase, req.params.workspaceId, req.user.id, payload);
    res.status(201).json({ channel });
  }

  async function listMessages(req, res) {
    const messages = await service.listMessages(req.supabase, req.params.workspaceId, req.params.channelId);
    res.status(200).json({ messages });
  }

  async function createMessage(req, res) {
    const payload = validateMessageCreate(req.body);
    const message = await service.createMessage(
      req.supabase,
      req.params.workspaceId,
      req.params.channelId,
      req.user.id,
      payload
    );
    res.status(201).json({ message });
  }

  return {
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
}

module.exports = { createCommunicationController };
