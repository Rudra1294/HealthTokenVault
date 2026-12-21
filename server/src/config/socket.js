import { Server } from 'socket.io';
import getCorsOptions from './cors.js';

const attachSocket = (httpServer) => new Server(httpServer, {
  cors: getCorsOptions(),
});

export default attachSocket;
