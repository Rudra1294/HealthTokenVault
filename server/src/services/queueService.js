import Counter from '../models/Counter.js';
import Ticket from '../models/Ticket.js';
import QueueEvent from '../models/QueueEvent.js';
import { getTodayQueueDate } from './tokenService.js';
import { emitQueueUpdated, emitTicketUpdated } from '../config/socket.js';

const queueError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const verifyCounterForStaff = async (counterId, staffUser) => {
  const counter = await Counter.findById(counterId);
  if (!counter) throw queueError(404, 'Counter not found.');
  if (!counter.isActive) throw queueError(409, 'Counter is not active.');
  if (counter.assignedStaffId?.toString() !== staffUser._id.toString()) {
    throw queueError(403, 'You are not assigned to this counter.');
  }
  return counter;
};

const callNextPatient = async ({ counterId, staffUser }) => {
  const counter = await verifyCounterForStaff(counterId, staffUser);
  const queueDate = getTodayQueueDate();
  const busyTicket = await Ticket.exists({
    counterId: counter._id,
    queueDate,
    status: { $in: ['CALLED', 'SERVING'] },
  });
  if (busyTicket) throw queueError(409, 'Counter is currently busy.');

  const ticket = await Ticket.findOneAndUpdate(
    {
      departmentId: counter.departmentId,
      queueDate,
      status: 'WAITING',
    },
    {
      $set: {
        status: 'CALLED',
        counterId: counter._id,
        calledAt: new Date(),
      },
    },
    {
      sort: { sequenceNumber: 1 },
      new: true,
    },
  );

  if (!ticket) throw queueError(404, 'No waiting patients in queue.');

  await QueueEvent.create({
    ticketId: ticket._id,
    eventType: 'QUEUE_CALLED',
    previousStatus: 'WAITING',
    newStatus: 'CALLED',
    performedBy: staffUser._id,
    counterId: counter._id,
  });
  const eventPayload = {
    eventType: 'QUEUE_CALLED',
    departmentId: counter.departmentId,
    ticketId: ticket._id,
    tokenNumber: ticket.tokenNumber,
    status: 'CALLED',
    counterId: counter._id,
  };
  emitQueueUpdated(counter.departmentId, eventPayload);
  emitTicketUpdated(ticket._id, eventPayload);
  return ticket;
};

const verifyOwnedTicket = async (ticketId, staffUser, requiredStatus) => {
  const ticket = await Ticket.findById(ticketId).populate('counterId');
  if (!ticket) throw queueError(404, 'Ticket not found.');
  if (ticket.status !== requiredStatus) {
    throw queueError(409, `Ticket must be ${requiredStatus} before this action.`);
  }
  if (!ticket.counterId) throw queueError(403, 'Ticket is not assigned to a counter.');
  if (ticket.counterId.assignedStaffId?.toString() !== staffUser._id.toString()) {
    throw queueError(403, 'You are not assigned to this ticket counter.');
  }
  return ticket;
};

const startServing = async ({ ticketId, staffUser }) => {
  const ticket = await verifyOwnedTicket(ticketId, staffUser, 'CALLED');
  ticket.status = 'SERVING';
  ticket.servingAt = new Date();
  await ticket.save();
  await QueueEvent.create({
    ticketId: ticket._id,
    eventType: 'QUEUE_SERVING',
    previousStatus: 'CALLED',
    newStatus: 'SERVING',
    performedBy: staffUser._id,
    counterId: ticket.counterId._id,
  });
  const eventPayload = {
    eventType: 'QUEUE_SERVING',
    departmentId: ticket.departmentId,
    ticketId: ticket._id,
    tokenNumber: ticket.tokenNumber,
    status: 'SERVING',
    counterId: ticket.counterId._id,
  };
  emitQueueUpdated(ticket.departmentId, eventPayload);
  emitTicketUpdated(ticket._id, eventPayload);
  return ticket;
};

const completeTicket = async ({ ticketId, staffUser }) => {
  const ticket = await verifyOwnedTicket(ticketId, staffUser, 'SERVING');
  ticket.status = 'COMPLETED';
  ticket.completedAt = new Date();
  await ticket.save();

  await QueueEvent.create({
    ticketId: ticket._id,
    eventType: 'QUEUE_COMPLETED',
    previousStatus: 'SERVING',
    newStatus: 'COMPLETED',
    performedBy: staffUser._id,
    counterId: ticket.counterId._id,
  });
  const eventPayload = {
    eventType: 'QUEUE_COMPLETED',
    departmentId: ticket.departmentId,
    ticketId: ticket._id,
    tokenNumber: ticket.tokenNumber,
    status: 'COMPLETED',
    counterId: ticket.counterId._id,
  };
  emitQueueUpdated(ticket.departmentId, eventPayload);
  emitTicketUpdated(ticket._id, eventPayload);
  return ticket;
};

export { callNextPatient, startServing, completeTicket };
