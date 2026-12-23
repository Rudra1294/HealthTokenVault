import Department from '../models/Department.js';
import QueueSequence from '../models/QueueSequence.js';
import Ticket from '../models/Ticket.js';
import Counter from '../models/Counter.js';
import QueueEvent from '../models/QueueEvent.js';
import { emitQueueUpdated, emitTicketUpdated } from '../config/socket.js';
import { notifyTicketEvent } from './notificationService.js';

const getTodayQueueDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const serviceError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getUserId = (user) => user?._id || user?.id || null;

const generateToken = async ({ departmentId, patientName, patientPhone, entryMethod, user }) => {
  const department = await Department.findById(departmentId);
  if (!department) throw serviceError(404, 'Department not found.');
  if (!department.isActive) throw serviceError(400, 'Department is closed.');
  if (!department.acceptingTokens) throw serviceError(409, 'Department is not accepting tokens.');

  const queueDate = getTodayQueueDate();
  const sequence = await QueueSequence.findOneAndUpdate(
    { departmentId: department._id, queueDate },
    { $inc: { lastSequence: 1 }, $set: { updatedAt: new Date() } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  const sequenceNumber = sequence.lastSequence;
  const patientsAhead = await Ticket.countDocuments({
    departmentId: department._id,
    queueDate,
    status: 'WAITING',
    sequenceNumber: { $lt: sequenceNumber },
  });
  const activeCounters = await Counter.countDocuments({
    departmentId: department._id,
    isActive: true,
    isAvailable: true,
  });
  const estimatedWaitMinutes = Math.round(
    (patientsAhead * department.averageServiceTime) / Math.max(activeCounters, 1),
  );
  const userId = getUserId(user);

  const ticket = await Ticket.create({
    tokenNumber: `${department.code}-${String(sequenceNumber).padStart(3, '0')}`,
    sequenceNumber,
    queueDate,
    patientId: user?.role === 'PATIENT' ? userId : null,
    patientName,
    patientPhone,
    departmentId: department._id,
    entryMethod: entryMethod || (user?.role === 'RECEPTIONIST' ? 'RECEPTION' : 'ONLINE'),
    status: 'WAITING',
    estimatedWaitMinutes,
  });

  await QueueEvent.create({
    ticketId: ticket._id,
    eventType: 'TOKEN_GENERATED',
    previousStatus: null,
    newStatus: 'WAITING',
    performedBy: userId,
  });

  const ticketDetails = ticket.toObject();
  const eventPayload = {
    eventType: 'TOKEN_GENERATED',
    departmentId: department._id,
    ticketId: ticket._id,
    tokenNumber: ticket.tokenNumber,
    status: 'WAITING',
    counterId: null,
  };
  emitQueueUpdated(department._id, eventPayload);
  emitTicketUpdated(ticket._id, eventPayload);
  try {
    await notifyTicketEvent({
      ticket,
      type: 'TOKEN_GENERATED',
      message: `Token ${ticket.tokenNumber} was generated successfully.`,
    });
  } catch (notificationError) {
    console.error(`TOKEN_GENERATED notification failed: ${notificationError.message}`);
  }

  return {
    ...ticketDetails,
    queuePosition: patientsAhead + 1,
  };
};

export { getTodayQueueDate, generateToken };
