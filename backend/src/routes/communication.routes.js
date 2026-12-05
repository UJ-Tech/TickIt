const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createDeviceRouter({ communicationController, authenticate }) {
  const router = express.Router();
  router.use(authenticate);
  router.post('/', asyncHandler(communicationController.registerDevice));
  router.delete(
    '/:deviceId',
    requireUuidParam('deviceId', 'invalid_device_id', 'Invalid device ID format.'),
    asyncHandler(communicationController.removeDevice)
  );
  return router;
}

function createNotificationRouter({ communicationController, authenticate }) {
  const router = express.Router();
  router.use(authenticate);
  router.get('/', asyncHandler(communicationController.listNotifications));
  router.post('/read-all', asyncHandler(communicationController.markAllNotificationsRead));
  router.post(
    '/:notificationId/read',
    requireUuidParam('notificationId', 'invalid_notification_id', 'Invalid notification ID format.'),
    asyncHandler(communicationController.markNotificationRead)
  );
  return router;
}

function createChannelRouter({ communicationController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const channelUuid = requireUuidParam('channelId', 'invalid_channel_id', 'Invalid channel ID format.');

  router.use(authenticate);
  router.get('/', member, asyncHandler(communicationController.listChannels));
  router.post('/', member, writer, asyncHandler(communicationController.createChannel));
  router.get('/:channelId/messages', channelUuid, member, asyncHandler(communicationController.listMessages));
  router.post('/:channelId/messages', channelUuid, member, writer, asyncHandler(communicationController.createMessage));

  return router;
}

module.exports = {
  createDeviceRouter,
  createNotificationRouter,
  createChannelRouter,
};
