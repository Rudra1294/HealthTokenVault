import { Router } from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import authorizeRoles from '../middleware/roleMiddleware.js';
import {
  getMyNotifications,
  getTicketNotifications,
} from '../controllers/notificationController.js';

const notificationRoutes = Router();

notificationRoutes.get(
  '/my',
  authMiddleware,
  authorizeRoles('PATIENT'),
  getMyNotifications,
);
notificationRoutes.get(
  '/ticket/:ticketId',
  authMiddleware,
  authorizeRoles('PATIENT', 'STAFF', 'RECEPTIONIST', 'ADMIN'),
  getTicketNotifications,
);

export default notificationRoutes;
