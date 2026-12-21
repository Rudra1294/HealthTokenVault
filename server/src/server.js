import 'dotenv/config';
import { createServer } from 'node:http';
import app from './app.js';
import connectDB from './config/db.js';
import attachSocket from './config/socket.js';

const startServer = async () => {
  try {
    await connectDB();

    const httpServer = createServer(app);
    attachSocket(httpServer);

    const port = Number(process.env.PORT) || 5000;
    httpServer.listen(port, () => {
      console.info(`HealthTokenVault server listening on port ${port}.`);
    });
  } catch (error) {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  }
};

startServer();
