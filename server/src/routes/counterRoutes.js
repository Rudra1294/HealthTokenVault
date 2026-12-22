import { Router } from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import authorizeRoles from '../middleware/roleMiddleware.js';
import validateMiddleware from '../middleware/validateMiddleware.js';
import {
  createCounter,
  listCounters,
  updateAvailability,
  updateCounter,
} from '../controllers/counterController.js';
import {
  counterAvailabilitySchema,
  createCounterSchema,
  updateCounterSchema,
} from '../validators/counterValidator.js';

const counterRoutes = Router();

counterRoutes.get('/', authMiddleware, authorizeRoles('STAFF', 'ADMIN', 'RECEPTIONIST'), listCounters);
counterRoutes.post('/', authMiddleware, authorizeRoles('ADMIN'), validateMiddleware(createCounterSchema), createCounter);
counterRoutes.put('/:id', authMiddleware, authorizeRoles('ADMIN'), validateMiddleware(updateCounterSchema), updateCounter);
counterRoutes.patch(
  '/:id/availability',
  authMiddleware,
  authorizeRoles('STAFF', 'ADMIN'),
  validateMiddleware(counterAvailabilitySchema),
  updateAvailability,
);

export default counterRoutes;
