import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getCurrentUser, login, logout, register } from '../controllers/authController.js';
import authMiddleware from '../middleware/authMiddleware.js';
import validateMiddleware from '../middleware/validateMiddleware.js';
import { loginSchema, registerSchema } from '../validators/authValidator.js';

const authRoutes = Router();

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
    data: null,
  },
});

authRoutes.post('/register', authRateLimit, validateMiddleware(registerSchema), register);
authRoutes.post('/login', authRateLimit, validateMiddleware(loginSchema), login);
authRoutes.get('/me', authMiddleware, getCurrentUser);
authRoutes.post('/logout', authMiddleware, logout);

export default authRoutes;
