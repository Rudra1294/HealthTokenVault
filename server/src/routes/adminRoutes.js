import { Router } from 'express';
import { createStaffSchema } from '../validators/adminValidator.js';
import { createStaff, listStaff } from '../controllers/adminController.js';
import authMiddleware from '../middleware/authMiddleware.js';
import authorizeRoles from '../middleware/roleMiddleware.js';
import validateMiddleware from '../middleware/validateMiddleware.js';

const adminRoutes = Router();

adminRoutes.use(authMiddleware, authorizeRoles('ADMIN'));
adminRoutes.get('/staff', listStaff);
adminRoutes.post('/staff', validateMiddleware(createStaffSchema), createStaff);

export default adminRoutes;
