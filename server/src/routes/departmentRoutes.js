import { Router } from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import authorizeRoles from '../middleware/roleMiddleware.js';
import validateMiddleware from '../middleware/validateMiddleware.js';
import {
  createDepartment,
  listDepartments,
  toggleDepartment,
  updateDepartment,
} from '../controllers/departmentController.js';
import {
  createDepartmentSchema,
  toggleDepartmentSchema,
  updateDepartmentSchema,
} from '../validators/departmentValidator.js';

const departmentRoutes = Router();
const adminOnly = [authMiddleware, authorizeRoles('ADMIN')];

departmentRoutes.get('/', listDepartments);
departmentRoutes.post('/', ...adminOnly, validateMiddleware(createDepartmentSchema), createDepartment);
departmentRoutes.put('/:id', ...adminOnly, validateMiddleware(updateDepartmentSchema), updateDepartment);
departmentRoutes.patch('/:id/toggle', ...adminOnly, validateMiddleware(toggleDepartmentSchema), toggleDepartment);

export default departmentRoutes;
