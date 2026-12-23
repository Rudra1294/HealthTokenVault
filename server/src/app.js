import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import getCorsOptions from './config/cors.js';
import errorMiddleware from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import counterRoutes from './routes/counterRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import queueRoutes from './routes/queueRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

dotenv.config();

const app = express();

app.set('trust proxy', 1);
app.use(express.json());
app.use(cors(getCorsOptions()));
app.use(helmet());

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/departments', departmentRoutes);
app.use('/api/v1/counters', counterRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/tickets', ticketRoutes);
app.use('/api/v1/queues', queueRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/notifications', notificationRoutes);

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'HealthTokenVault API is healthy.',
    data: {
      status: 'ok',
      database: 'healthtokenvault',
    },
  });
});

app.use(errorMiddleware);

export default app;
