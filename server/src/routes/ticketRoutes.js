import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import authMiddleware from '../middleware/authMiddleware.js';
import authorizeRoles from '../middleware/roleMiddleware.js';
import validateMiddleware from '../middleware/validateMiddleware.js';
import { recallTicketSchema, ticketSchema } from '../validators/ticketValidator.js';
import {
  cancelTicket,
  createTicket,
  getMyTickets,
  getTicketById,
  listTickets,
  recallTicketHandler,
  getTicketEvents,
} from '../controllers/ticketController.js';

const ticketRoutes = Router();
const ticketRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many ticket-generation attempts. Please try again later.',
    data: null,
  },
});

ticketRoutes.post(
  '/',
  ticketRateLimit,
  authMiddleware,
  authorizeRoles('PATIENT', 'RECEPTIONIST'),
  validateMiddleware(ticketSchema),
  createTicket,
);
ticketRoutes.get('/my-tickets', authMiddleware, authorizeRoles('PATIENT'), getMyTickets);
ticketRoutes.get('/', authMiddleware, authorizeRoles('STAFF', 'RECEPTIONIST', 'ADMIN'), listTickets);
ticketRoutes.get('/:id', authMiddleware, getTicketById);
ticketRoutes.patch('/:id/cancel', authMiddleware, authorizeRoles('PATIENT', 'RECEPTIONIST', 'ADMIN'), cancelTicket);
ticketRoutes.patch(
  '/:id/recall',
  authMiddleware,
  authorizeRoles('STAFF'),
  validateMiddleware(recallTicketSchema),
  recallTicketHandler,
);
ticketRoutes.get(
  '/:id/events',
  authMiddleware,
  authorizeRoles('STAFF', 'RECEPTIONIST', 'ADMIN'),
  getTicketEvents,
);

export default ticketRoutes;
