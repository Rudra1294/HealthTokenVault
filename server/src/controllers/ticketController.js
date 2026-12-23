import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';
import QueueEvent from '../models/QueueEvent.js';
import Counter from '../models/Counter.js';
import { generateToken, getTodayQueueDate } from '../services/tokenService.js';
import { emitQueueUpdated, emitTicketUpdated } from '../config/socket.js';
import { recallTicket } from '../services/queueService.js';
import { notifyTicketEvent } from '../services/notificationService.js';

const withCurrentQueueDetails = async (ticket) => {
  const ticketData = ticket.toObject();
  if (ticket.status !== 'WAITING') {
    return { ...ticketData, queuePosition: 0 };
  }

  const queueDate = getTodayQueueDate();
  const [patientsAhead, activeCounters] = await Promise.all([
    Ticket.countDocuments({
      departmentId: ticket.departmentId._id,
      queueDate,
      status: 'WAITING',
      sequenceNumber: { $lt: ticket.sequenceNumber },
    }),
    Counter.countDocuments({
      departmentId: ticket.departmentId._id,
      isActive: true,
      isAvailable: true,
    }),
  ]);
  const averageServiceTime = ticket.departmentId.averageServiceTime;

  return {
    ...ticketData,
    queuePosition: patientsAhead + 1,
    estimatedWaitMinutes: Math.round(
      (patientsAhead * averageServiceTime) / Math.max(activeCounters, 1),
    ),
  };
};

const createTicket = async (req, res, next) => {
  try {
    const ticket = await generateToken({
      ...req.body,
      user: req.user,
    });
    res.status(201).json({
      success: true,
      message: 'Ticket generated successfully.',
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

const getMyTickets = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required.', data: null });
      return;
    }

    const tickets = await Ticket.find({ patientId: userId })
      .populate('departmentId', 'name code averageServiceTime')
      .populate('counterId', 'counterName counterNumber')
      .sort({ createdAt: -1 });
    const ticketDetails = await Promise.all(tickets.map(withCurrentQueueDetails));
    res.status(200).json({
      success: true,
      message: 'Your tickets retrieved successfully.',
      data: ticketDetails,
    });
  } catch (error) {
    next(error);
  }
};

const getTicketById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.', data: null });
      return;
    }

    const ticket = await Ticket.findById(req.params.id)
      .populate('departmentId', 'name code averageServiceTime')
      .populate('counterId', 'counterName counterNumber');
    if (!ticket) {
      res.status(404).json({ success: false, message: 'Ticket not found.', data: null });
      return;
    }

    if (req.user.role === 'PATIENT' && ticket.patientId?.toString() !== req.user._id.toString()) {
      res.status(403).json({
        success: false,
        message: 'You do not have permission to view this ticket.',
        data: null,
      });
      return;
    }

    const ticketDetails = await withCurrentQueueDetails(ticket);
    res.status(200).json({
      success: true,
      message: 'Ticket retrieved successfully.',
      data: ticketDetails,
    });
  } catch (error) {
    next(error);
  }
};

const listTickets = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.departmentId) {
      if (!mongoose.isValidObjectId(req.query.departmentId)) {
        res.status(400).json({ success: false, message: 'Invalid department ID.', data: null });
        return;
      }
      filter.departmentId = req.query.departmentId;
    }
    if (req.query.status) filter.status = req.query.status;
    if (req.query.queueDate) filter.queueDate = req.query.queueDate;
    if (req.query.tokenNumber) filter.tokenNumber = req.query.tokenNumber;

    const tickets = await Ticket.find(filter)
      .populate('departmentId', 'name code')
      .populate('counterId', 'counterName counterNumber')
      .sort({ queueDate: -1, sequenceNumber: 1 });
    res.status(200).json({
      success: true,
      message: 'Tickets retrieved successfully.',
      data: tickets,
    });
  } catch (error) {
    next(error);
  }
};

const cancelTicket = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.', data: null });
      return;
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, message: 'Ticket not found.', data: null });
      return;
    }
    if (req.user.role === 'PATIENT' && ticket.patientId?.toString() !== req.user._id.toString()) {
      res.status(403).json({
        success: false,
        message: 'You do not have permission to cancel this ticket.',
        data: null,
      });
      return;
    }
    if (ticket.status !== 'WAITING') {
      res.status(409).json({
        success: false,
        message: `Cannot cancel a ticket with status ${ticket.status}.`,
        data: null,
      });
      return;
    }

    const previousStatus = ticket.status;
    ticket.status = 'CANCELLED';
    await ticket.save();
    await QueueEvent.create({
      ticketId: ticket._id,
      eventType: 'TOKEN_CANCELLED',
      previousStatus,
      newStatus: 'CANCELLED',
      performedBy: req.user._id,
      counterId: ticket.counterId,
    });
    const eventPayload = {
      eventType: 'TOKEN_CANCELLED',
      departmentId: ticket.departmentId,
      ticketId: ticket._id,
      tokenNumber: ticket.tokenNumber,
      status: 'CANCELLED',
      counterId: ticket.counterId,
    };
    emitQueueUpdated(ticket.departmentId, eventPayload);
    emitTicketUpdated(ticket._id, eventPayload);
    try {
      await notifyTicketEvent({
        ticket,
        type: 'TOKEN_CANCELLED',
        message: `Token ${ticket.tokenNumber} was cancelled.`,
      });
    } catch (notificationError) {
      console.error(`TOKEN_CANCELLED notification failed: ${notificationError.message}`);
    }

    res.status(200).json({
      success: true,
      message: 'Ticket cancelled successfully.',
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

const recallTicketHandler = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.', data: null });
      return;
    }
    const ticket = await recallTicket({
      ticketId: req.params.id,
      staffUser: req.user,
      counterId: req.body.counterId,
      remarks: req.body.remarks,
    });
    res.status(200).json({
      success: true,
      message: 'Ticket recalled successfully.',
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

const getTicketEvents = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.', data: null });
      return;
    }
    if (!await Ticket.exists({ _id: req.params.id })) {
      res.status(404).json({ success: false, message: 'Ticket not found.', data: null });
      return;
    }
    const events = await QueueEvent.find({ ticketId: req.params.id })
      .populate('performedBy', 'name role')
      .populate('counterId', 'counterName counterNumber')
      .sort({ createdAt: 1 });
    res.status(200).json({
      success: true,
      message: 'Ticket events retrieved successfully.',
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

export { createTicket, getMyTickets, getTicketById, listTickets, cancelTicket, recallTicketHandler, getTicketEvents };
