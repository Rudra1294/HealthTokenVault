import Counter from '../models/Counter.js';
import Ticket from '../models/Ticket.js';
import QueueEvent from '../models/QueueEvent.js';
import Department from '../models/Department.js';
import { getTodayQueueDate } from './tokenService.js';
import { emitQueueUpdated, emitTicketUpdated } from '../config/socket.js';
import { notifyTicketEvent, notifyApproachingTurns } from './notificationService.js';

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
    status: { $in: ['CALLED', 'RECALLED', 'SERVING'] },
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
  try {
    await notifyTicketEvent({
      ticket,
      type: 'TOKEN_CALLED',
      message: `Token ${ticket.tokenNumber} is called to ${counter.counterName}, Counter ${counter.counterNumber}.`,
    });
    await notifyApproachingTurns({
      departmentId: counter.departmentId,
      queueDate,
      threshold: 2,
    });
  } catch (notificationError) {
    console.error(`Call-next notifications failed: ${notificationError.message}`);
  }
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

const verifyOwnedActiveTicket = async (ticketId, staffUser, allowedStatuses) => {
  const ticket = await Ticket.findById(ticketId).populate('counterId');
  if (!ticket) throw queueError(404, 'Ticket not found.');
  if (!allowedStatuses.includes(ticket.status)) {
    throw queueError(409, `Ticket must be ${allowedStatuses.join(' or ')} before this action.`);
  }
  if (!ticket.counterId) throw queueError(403, 'Ticket is not assigned to a counter.');
  if (ticket.counterId.assignedStaffId?.toString() !== staffUser._id.toString()) {
    throw queueError(403, 'You are not assigned to this ticket counter.');
  }
  return ticket;
};

const startServing = async ({ ticketId, staffUser }) => {
  const ticket = await verifyOwnedActiveTicket(ticketId, staffUser, ['CALLED', 'RECALLED']);
  const previousStatus = ticket.status;
  ticket.status = 'SERVING';
  ticket.servingAt = new Date();
  await ticket.save();
  await QueueEvent.create({
    ticketId: ticket._id,
    eventType: 'QUEUE_SERVING',
    previousStatus,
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
  try {
    await notifyTicketEvent({
      ticket,
      type: 'TOKEN_COMPLETED',
      message: `Token ${ticket.tokenNumber} has completed service.`,
    });
  } catch (notificationError) {
    console.error(`TOKEN_COMPLETED notification failed: ${notificationError.message}`);
  }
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

const markNoShow = async ({ ticketId, staffUser, remarks }) => {
  const ticket = await verifyOwnedActiveTicket(ticketId, staffUser, ['CALLED', 'RECALLED']);
  if (!ticket.calledAt) {
    throw queueError(409, 'No-show grace period is active. 1 second remaining.');
  }
  const department = await Department.findById(ticket.departmentId).select('noShowGraceMinutes');
  const graceMinutes = department?.noShowGraceMinutes ?? 2;
  const elapsedMs = Date.now() - new Date(ticket.calledAt).getTime();
  const graceMs = graceMinutes * 60 * 1000;
  if (!ticket.calledAt || elapsedMs < graceMs) {
    const remainingMs = ticket.calledAt ? graceMs - elapsedMs : graceMs;
    const remainingSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
    throw queueError(
      409,
      `No-show grace period is active. ${remainingSeconds} second${remainingSeconds === 1 ? '' : 's'} remaining.`,
    );
  }

  const previousStatus = ticket.status;
  ticket.status = 'NO_SHOW';
  await ticket.save();
  await QueueEvent.create({
    ticketId: ticket._id,
    eventType: 'TICKET_NO_SHOW',
    previousStatus,
    newStatus: 'NO_SHOW',
    performedBy: staffUser._id,
    counterId: ticket.counterId._id,
    remarks,
  });
  const eventPayload = {
    eventType: 'TICKET_NO_SHOW',
    departmentId: ticket.departmentId,
    ticketId: ticket._id,
    tokenNumber: ticket.tokenNumber,
    status: 'NO_SHOW',
    counterId: ticket.counterId._id,
  };
  emitQueueUpdated(ticket.departmentId, eventPayload);
  emitTicketUpdated(ticket._id, eventPayload);
  return ticket;
};

const recallTicket = async ({ ticketId, staffUser, counterId, remarks }) => {
  const staffUserId = staffUser._id;
  let counter;

  if (counterId) {
    counter = await Counter.findById(counterId);
    if (!counter) throw queueError(404, 'Counter not found.');
  } else {
    counter = await Counter.findOne({
      assignedStaffId: staffUserId,
      isActive: true,
    });
  }

  if (!counter) throw queueError(404, 'Assigned active counter not found.');
  if (!counter.isActive) throw queueError(409, 'Counter is not active.');
  if (counter.assignedStaffId?.toString() !== staffUserId.toString()) {
    throw queueError(403, 'You are not assigned to this counter.');
  }

  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw queueError(404, 'Ticket not found.');
  if (ticket.departmentId.toString() !== counter.departmentId.toString()) {
    throw queueError(403, 'Ticket does not belong to this counter department.');
  }
  if (ticket.queueDate !== getTodayQueueDate()) {
    throw queueError(409, 'Tickets from past days cannot be recalled.');
  }

  const previousStatus = ticket.status;
  if (ticket.status === 'CALLED') {
    if (ticket.counterId?.toString() !== counter._id.toString()) {
      throw queueError(403, 'Ticket is not assigned to this counter.');
    }
    ticket.status = 'RECALLED';
    ticket.calledAt = new Date();
  } else if (ticket.status === 'NO_SHOW') {
    const busyTicket = await Ticket.exists({
      counterId: counter._id,
      queueDate: getTodayQueueDate(),
      status: { $in: ['CALLED', 'RECALLED', 'SERVING'] },
    });
    if (busyTicket) throw queueError(409, 'Counter is currently busy.');
    ticket.status = 'RECALLED';
    ticket.counterId = counter._id;
    ticket.calledAt = new Date();
  } else {
    throw queueError(409, `Cannot recall a ticket with status ${ticket.status}.`);
  }

  await ticket.save();
  await QueueEvent.create({
    ticketId: ticket._id,
    eventType: 'TICKET_RECALLED',
    previousStatus,
    newStatus: 'RECALLED',
    performedBy: staffUserId,
    counterId: counter._id,
    remarks,
  });
  const eventPayload = {
    eventType: 'TICKET_RECALLED',
    departmentId: counter.departmentId,
    ticketId: ticket._id,
    tokenNumber: ticket.tokenNumber,
    status: 'RECALLED',
    counterId: counter._id,
  };
  emitQueueUpdated(counter.departmentId, eventPayload);
  emitTicketUpdated(ticket._id, eventPayload);
  try {
    await notifyTicketEvent({
      ticket,
      type: 'TOKEN_CALLED',
      message: `Token ${ticket.tokenNumber} was recalled to ${counter.counterName}, Counter ${counter.counterNumber}.`,
    });
  } catch (notificationError) {
    console.error(`Recall notification failed: ${notificationError.message}`);
  }
  return ticket;
};

export { callNextPatient, startServing, completeTicket, markNoShow, recallTicket };
