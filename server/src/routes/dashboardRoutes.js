import { Router } from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import authorizeRoles from '../middleware/roleMiddleware.js';
import {
  getStats,
  getDepartmentStatsHandler,
  getWaitingTimeStatsHandler,
  getNoShowRateStatsHandler,
} from '../controllers/analyticsController.js';

const dashboardRoutes = Router();

dashboardRoutes.use(authMiddleware, authorizeRoles('ADMIN'));
dashboardRoutes.get('/stats', getStats);
dashboardRoutes.get('/department-stats', getDepartmentStatsHandler);
dashboardRoutes.get('/waiting-time', getWaitingTimeStatsHandler);
dashboardRoutes.get('/no-show-rate', getNoShowRateStatsHandler);

export default dashboardRoutes;
