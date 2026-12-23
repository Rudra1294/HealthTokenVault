import Notification from '../models/Notification.js';
import Ticket from '../models/Ticket.js';
import { emitTicketNotification } from '../config/socket.js';

const notifyTicketEvent = async ({ ticket, type, message }) => {
  const patientId = ticket.patientId || null;
  const notification = await Notification.create({
    ticketId: ticket._id,
    patientId,
    type,
    channel: 'IN_APP',
    message,
    deliveryStatus: 'SENT',
    sentAt: new Date(),
  });

  if (ticket.patientPhone && ['TOKEN_CALLED', 'TURN_APPROACHING'].includes(type)) {
    await Notification.create({
      ticketId: ticket._id,
      patientId,
      type,
      channel: 'SMS',
      message,
      deliveryStatus: 'SIMULATED',
      sentAt: new Date(),
    });
  }

  emitTicketNotification(ticket._id, {
    notificationId: notification._id,
    ticketId: ticket._id,
    tokenNumber: ticket.tokenNumber,
    type,
    message,
    createdAt: notification.createdAt,
  });

  return notification;
};

const notifyApproachingTurns = async ({ departmentId, queueDate, threshold = 2 }) => {
  const safeThreshold = Math.max(0, Number(threshold) || 0);
  if (safeThreshold === 0) return [];

  const tickets = await Ticket.find({
    departmentId,
    queueDate,
    status: 'WAITING',
  })
    .sort({ sequenceNumber: 1 })
    .limit(safeThreshold);

  const notifications = [];
  for (const ticket of tickets) {
    const existing = await Notification.exists({
      ticketId: ticket._id,
      type: 'TURN_APPROACHING',
      channel: 'IN_APP',
    });
    if (existing) continue;

    const notification = await notifyTicketEvent({
      ticket,
      type: 'TURN_APPROACHING',
      message: `You are next or near the front of the ${ticket.tokenNumber} queue.`,
    });
    notifications.push(notification);
  }
  return notifications;
};

export { notifyTicketEvent, notifyApproachingTurns };
