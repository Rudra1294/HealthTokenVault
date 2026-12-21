import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import getCorsOptions from './config/cors.js';
import errorMiddleware from './middleware/errorMiddleware.js';

dotenv.config();

const app = express();

app.use(express.json());
app.use(cors(getCorsOptions()));
app.use(helmet());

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
