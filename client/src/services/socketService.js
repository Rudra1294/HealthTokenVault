import { io } from 'socket.io-client';

let socket = null;

const activeRooms = {
  department: new Set(),
  counter: new Set(),
  ticket: new Set(),
  display: false,
};

const getSocket = () => {
  if (!socket) {
    const socketUrl = import.meta.env.VITE_SOCKET_URL
      || (import.meta.env.DEV ? 'http://localhost:5000' : '');
    if (!socketUrl) {
      throw new Error('VITE_SOCKET_URL is required in deployed builds.');
    }
    socket = io(socketUrl, {
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      autoConnect: false,
    });

    socket.on('connect', () => {
      activeRooms.department.forEach((id) => socket.emit('join:department', id));
      activeRooms.counter.forEach((id) => socket.emit('join:counter', id));
      activeRooms.ticket.forEach((id) => socket.emit('join:ticket', id));
      if (activeRooms.display) socket.emit('join:display');
    });
  }
  return socket;
};

const connectSocket = () => {
  const client = getSocket();
  if (!client.connected) client.connect();
  return client;
};

const disconnectSocket = () => {
  const client = getSocket();
  if (client.connected) client.disconnect();
};

const joinDepartmentRoom = (departmentId) => {
  if (!departmentId) return;
  activeRooms.department.add(departmentId);
  const client = getSocket();
  if (client.connected) client.emit('join:department', departmentId);
};

const leaveDepartmentRoom = (departmentId) => {
  if (!departmentId) return;
  activeRooms.department.delete(departmentId);
  const client = getSocket();
  if (client.connected) client.emit('leave:department', departmentId);
};

const joinCounterRoom = (counterId) => {
  if (!counterId) return;
  activeRooms.counter.add(counterId);
  const client = getSocket();
  if (client.connected) client.emit('join:counter', counterId);
};

const leaveCounterRoom = (counterId) => {
  if (!counterId) return;
  activeRooms.counter.delete(counterId);
  const client = getSocket();
  if (client.connected) client.emit('leave:counter', counterId);
};

const joinTicketRoom = (ticketId) => {
  if (!ticketId) return;
  activeRooms.ticket.add(ticketId);
  const client = getSocket();
  if (client.connected) client.emit('join:ticket', ticketId);
};

const leaveTicketRoom = (ticketId) => {
  if (!ticketId) return;
  activeRooms.ticket.delete(ticketId);
  const client = getSocket();
  if (client.connected) client.emit('leave:ticket', ticketId);
};

const joinPublicDisplay = () => {
  activeRooms.display = true;
  const client = getSocket();
  if (client.connected) client.emit('join:display');
};

const leavePublicDisplay = () => {
  activeRooms.display = false;
  const client = getSocket();
  if (client.connected) client.emit('leave:display');
};

export {
  getSocket,
  connectSocket,
  disconnectSocket,
  joinDepartmentRoom,
  leaveDepartmentRoom,
  joinCounterRoom,
  leaveCounterRoom,
  joinTicketRoom,
  leaveTicketRoom,
  joinPublicDisplay,
  leavePublicDisplay,
};
