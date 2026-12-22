import { Router } from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import authorizeRoles from '../middleware/roleMiddleware.js';
import validateMiddleware from '../middleware/validateMiddleware.js';
import { callNextSchema, noShowSchema } from '../validators/queueValidator.js';
import {
  callNext,
  completeTicket,
  getDepartmentQueue,
  getPublicQueueStatus,
  startTicket,
  noShowTicket,
} from '../controllers/queueController.js';

const queueRoutes = Router();

queueRoutes.get('/:departmentId/status', getPublicQueueStatus);
queueRoutes.get(
  '/:departmentId',
  authMiddleware,
  authorizeRoles('STAFF', 'RECEPTIONIST', 'ADMIN'),
  getDepartmentQueue,
);
queueRoutes.post(
  '/call-next',
  authMiddleware,
  authorizeRoles('STAFF'),
  validateMiddleware(callNextSchema),
  callNext,
);
queueRoutes.patch(
  '/:ticketId/start',
  authMiddleware,
  authorizeRoles('STAFF'),
  startTicket,
);
queueRoutes.patch(
  '/:ticketId/complete',
  authMiddleware,
  authorizeRoles('STAFF'),
  completeTicket,
);
queueRoutes.patch(
  '/:ticketId/no-show',
  authMiddleware,
  authorizeRoles('STAFF'),
  validateMiddleware(noShowSchema),
  noShowTicket,
);

export default queueRoutes;
