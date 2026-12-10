const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { createHealthRouter } = require('./routes/health.routes');
const { createAnonClient } = require('./config/supabase');
const { createAuthRouter } = require('./routes/auth.routes');
const { createMeRouter } = require('./routes/me.routes');
const { createWorkspaceRouter } = require('./routes/workspace.routes');
const { createInviteRouter } = require('./routes/invite.routes');
const { createBoardRouter } = require('./routes/board.routes');
const { createTaskRouter } = require('./routes/task.routes');
const { createNoteRouter } = require('./routes/note.routes');
const { createChecklistRouter } = require('./routes/checklist.routes');
const { createCommentRouter } = require('./routes/comment.routes');
const { createApprovalRouter } = require('./routes/approval.routes');
const { createFocusRouter } = require('./routes/focus.routes');
const { createSyncRouter } = require('./routes/sync.routes');
const { createDeviceRouter, createNotificationRouter, createChannelRouter } = require('./routes/communication.routes');
const { createRuleRouter } = require('./routes/rule.routes');
const {
  createSearchRouter,
  createFileRouter,
  createExportRouter,
  createDeletionRouter,
} = require('./routes/findControl.routes');
const { createAuthService } = require('./services/auth.service');
const { createMailService } = require('./services/mail.service');
const { createAuthController } = require('./controllers/auth.controller');
const { createMeController } = require('./controllers/me.controller');
const { createWorkspaceController } = require('./controllers/workspace.controller');
const { createInviteController } = require('./controllers/invite.controller');
const { createBoardController } = require('./controllers/board.controller');
const { createTaskController } = require('./controllers/task.controller');
const { createNoteController } = require('./controllers/note.controller');
const { createChecklistController } = require('./controllers/checklist.controller');
const { createCommentController } = require('./controllers/comment.controller');
const { createApprovalController } = require('./controllers/approval.controller');
const { createFocusController } = require('./controllers/focus.controller');
const { createSyncController } = require('./controllers/sync.controller');
const { createCommunicationController } = require('./controllers/communication.controller');
const { createRuleController } = require('./controllers/rule.controller');
const { createFindControlController } = require('./controllers/findControl.controller');
const { createAuthenticateMiddleware } = require('./middleware/authenticate');
const { createRateLimiter } = require('./middleware/rateLimiter');
const { createCompressionMiddleware } = require('./middleware/compression');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp(config, options = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.locals.accountDeletionGraceDays = config.accountDeletionGraceDays || 14;
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(createCompressionMiddleware());

  const allowedOrigins = new Set(config.allowedOrigins || []);
  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser / mobile native requests without an Origin header
        if (!origin) {
          return callback(null, true);
        }
        if (allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS_NOT_ALLOWED'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false,
    })
  );

  app.use(express.json({ limit: '100kb' }));

  // Health checks must not consume a client's budget: an uptime probe behind
  // the same address would otherwise starve real users. `/api/health` is static
  // so deploys stay up; `/api/health/db` confirms the database is reachable.
  const supabase = options.supabase || createAnonClient(config);
  app.use('/api/health', createHealthRouter({ supabase }));

  // 100 requests per 15 minutes was low enough that one app bootstrap plus a
  // few screens of traffic could lock an account out, and the shared-IP key
  // meant one busy network locked everyone out together.
  const limiter =
    options.rateLimiter ||
    createRateLimiter({ windowMs: 15 * 60 * 1000, max: 600 });
  app.use('/api', limiter);

  const mailService = options.mailService || createMailService(config, options);
  const authService = options.authService || createAuthService(config, options);
  const authController = createAuthController(authService, config);
  const authenticate = options.authenticate || createAuthenticateMiddleware(config, options);
  app.use(
    '/api/auth',
    createAuthRouter({
      authController,
      authenticate,
      authRateLimiter: options.authRateLimiter,
    })
  );

  const meController = createMeController(options.meService);
  const communicationController = createCommunicationController(options.communicationService);
  const findControlController = createFindControlController(options.findControlService, mailService);
  app.use('/api/me/devices', createDeviceRouter({ communicationController, authenticate }));
  app.use('/api/me/notifications', createNotificationRouter({ communicationController, authenticate }));
  app.use('/api/me/exports', createExportRouter({ findControlController, authenticate }));
  // Account deletion has an explicit lifecycle endpoint. Keep the former path
  // mounted during the app rollout so an installed older client can still
  // cancel a request it has already made.
  const deletionRouter = createDeletionRouter({ findControlController, authenticate });
  app.use('/api/me/delete', deletionRouter);
  app.use('/api/me/deletion', createDeletionRouter({ findControlController, authenticate }));
  app.use('/api/me', createMeRouter({ meController, authenticate }));

  const workspaceController = createWorkspaceController(options.workspaceService);
  const inviteController = createInviteController(options.inviteService, mailService);
  const boardController = createBoardController(options.boardService);
  const taskController = createTaskController(options.taskService);
  const noteController = createNoteController(options.noteService);
  const checklistController = createChecklistController(options.checklistService);
  const commentController = createCommentController(options.commentService);
  const approvalController = createApprovalController(options.approvalService);
  const focusController = createFocusController(options.focusService);
  const syncController = createSyncController(options.syncService);
  const ruleController = createRuleController(options.ruleService);

  app.use(
    '/api/workspaces',
    createWorkspaceRouter({ workspaceController, inviteController, authenticate })
  );
  app.use('/api/invites', createInviteRouter({ inviteController, authenticate }));
  app.use('/api/workspaces/:workspaceId/boards', createBoardRouter({ boardController, authenticate }));
  app.use('/api/workspaces/:workspaceId/tasks', createTaskRouter({ taskController, authenticate }));
  app.use('/api/workspaces/:workspaceId/notes', createNoteRouter({ noteController, authenticate }));
  app.use('/api/workspaces/:workspaceId/notes/:noteId/checklists', createChecklistRouter({ checklistController, authenticate }));
  app.use('/api/workspaces/:workspaceId/tasks/:taskId/comments', createCommentRouter({ commentController, authenticate }));
  app.use('/api/workspaces/:workspaceId/approvals', createApprovalRouter({ approvalController, authenticate }));
  app.use('/api/workspaces/:workspaceId/focus-sessions', createFocusRouter({ focusController, authenticate }));
  app.use('/api/workspaces/:workspaceId/sync', createSyncRouter({ syncController, authenticate }));
  app.use('/api/workspaces/:workspaceId/channels', createChannelRouter({ communicationController, authenticate }));
  app.use('/api/workspaces/:workspaceId/rules', createRuleRouter({ ruleController, authenticate }));
  app.use('/api/workspaces/:workspaceId/search', createSearchRouter({ findControlController, authenticate }));
  app.use('/api/workspaces/:workspaceId/files', createFileRouter({ findControlController, authenticate }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };

