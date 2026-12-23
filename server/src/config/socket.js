import { Server } from 'socket.io';
import mongoose from 'mongoose';
import getCorsOptions from './cors.js';

let io = null;

const toId = (value) => {
  if (value === null || value === undefined) return null;
  return value.toString();
};

const safePayload = (payload = {}) => ({
  eventType: payload.eventType ?? null,
  departmentId: toId(payload.departmentId),
  ticketId: toId(payload.ticketId),
  tokenNumber: payload.tokenNumber ?? null,
  status: payload.status ?? null,
  counterId: toId(payload.counterId),
  timestamp: payload.timestamp ?? new Date().toISOString(),
});

const isValidRoomId = (value) => (
  typeof value === 'string' && mongoose.isValidObjectId(value)
);

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: getCorsOptions(),
  });

  io.on('connection', (socket) => {
    const subscribe = (eventName, prefix) => {
      socket.on(eventName, (id) => {
        if (!isValidRoomId(id)) return;
        socket.join(`${prefix}:${id}`);
      });
    };
    const unsubscribe = (eventName, prefix) => {
      socket.on(eventName, (id) => {
        if (!isValidRoomId(id)) return;
        socket.leave(`${prefix}:${id}`);
      });
    };

    subscribe('join:department', 'department');
    subscribe('join:counter', 'counter');
    subscribe('join:ticket', 'ticket');
    unsubscribe('leave:department', 'department');
    unsubscribe('leave:counter', 'counter');
    unsubscribe('leave:ticket', 'ticket');

    socket.on('join:display', () => {
      socket.join('display:public');
    });
    socket.on('leave:display', () => {
      socket.leave('display:public');
    });
  });

  return io;
};

const getIO = () => io;

const emitQueueUpdated = (departmentId, payload) => {
  if (!io) return;
  const safe = safePayload({ ...payload, departmentId });
  io.to(`department:${departmentId}`).emit('queue:updated', safe);
  io.to('display:public').emit('queue:updated', safe);
};

const emitTicketUpdated = (ticketId, payload) => {
  if (!io) return;
  io.to(`ticket:${ticketId}`).emit('ticket:updated', safePayload({
    ...payload,
    ticketId,
  }));
};

const emitCounterUpdated = (departmentId, counterId, payload) => {
  if (!io) return;
  const safe = safePayload({
    ...payload,
    departmentId,
    counterId,
  });
  io.to(`department:${departmentId}`).emit('counter:updated', safe);
  io.to(`counter:${counterId}`).emit('counter:updated', safe);
};

const emitTicketNotification = (ticketId, payload) => {
  if (!io) return;
  io.to(`ticket:${ticketId}`).emit('notification:new', {
    notificationId: payload.notificationId?.toString?.() || null,
    ticketId: ticketId?.toString?.() || null,
    tokenNumber: payload.tokenNumber ?? null,
    type: payload.type ?? null,
    message: payload.message ?? null,
    createdAt: payload.createdAt ?? new Date().toISOString(),
  });
};

export {
  initSocket,
  getIO,
  emitQueueUpdated,
  emitTicketUpdated,
  emitCounterUpdated,
  emitTicketNotification,
};
