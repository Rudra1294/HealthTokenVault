import 'dotenv/config';
import { createServer } from 'node:http';
import app from './app.js';
import connectDB from './config/db.js';
import { getIO, initSocket } from './config/socket.js';
import mongoose from 'mongoose';

const startServer = async () => {
  try {
    await connectDB();

    const httpServer = createServer(app);
    initSocket(httpServer);

    const port = Number(process.env.PORT) || 5000;
    httpServer.listen(port, () => {
      console.info(`HealthTokenVault server listening on port ${port}.`);
    });

    let shuttingDown = false;
    const shutdown = (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.info(`${signal} received; shutting down gracefully.`);

      const io = getIO();
      if (io) {
        io.close();
      }
      httpServer.close(async () => {
        try {
          await mongoose.disconnect();
          console.info('HTTP server and MongoDB connection closed.');
        } catch (error) {
          console.error(`MongoDB shutdown failed: ${error.message}`);
        }
      });
    };

    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  }
};

startServer();
