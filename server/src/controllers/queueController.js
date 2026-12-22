import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';
import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import {
  callNextPatient,
  startServing,
  completeTicket as completeTicketService,
} from '../services/queueService.js';
import { getTodayQueueDate } from '../services/tokenService.js';

const getDepartmentQueue = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.departmentId)) {
      res.status(400).json({ success: false, message: 'Invalid department ID.', data: null });
      return;
    }
    if (!await Department.exists({ _id: req.params.departmentId })) {
      res.status(404).json({ success: false, message: 'Department not found.', data: null });
      return;
    }

    const queueDate = getTodayQueueDate();
    const tickets = await Ticket.find({
      departmentId: req.params.departmentId,
      queueDate,
    })
      .populate('counterId', 'counterName counterNumber')
      .sort({ sequenceNumber: 1 });

    res.status(200).json({
      success: true,
      message: 'Department queue retrieved successfully.',
      data: tickets,
    });
  } catch (error) {
    next(error);
  }
};

const getPublicQueueStatus = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.departmentId)) {
      res.status(400).json({ success: false, message: 'Invalid department ID.', data: null });
      return;
    }
    if (!await Department.exists({ _id: req.params.departmentId })) {
      res.status(404).json({ success: false, message: 'Department not found.', data: null });
      return;
    }

    const queueDate = getTodayQueueDate();
    const tickets = await Ticket.find({
      departmentId: req.params.departmentId,
      queueDate,
      status: { $in: ['WAITING', 'CALLED', 'SERVING'] },
    })
      .select('tokenNumber status estimatedWaitMinutes counterId')
      .populate('counterId', 'counterName counterNumber')
      .sort({ sequenceNumber: 1 })
      .lean();

    const waitingCount = tickets.filter((ticket) => ticket.status === 'WAITING').length;
    const safeTickets = tickets.map((ticket) => ({
      tokenNumber: ticket.tokenNumber,
      status: ticket.status,
      counterNumber: ticket.counterId?.counterNumber || null,
      counterName: ticket.counterId?.counterName || null,
      estimatedWaitMinutes: ticket.estimatedWaitMinutes ?? null,
    }));

    res.status(200).json({
      success: true,
      message: 'Public queue status retrieved successfully.',
      data: {
        tickets: safeTickets,
        waitingCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

const callNext = async (req, res, next) => {
  try {
    const ticket = await callNextPatient({
      counterId: req.body.counterId,
      staffUser: req.user,
    });
    res.status(200).json({
      success: true,
      message: 'Next patient called successfully.',
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

const startTicket = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.ticketId)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.', data: null });
      return;
    }
    const ticket = await startServing({
      ticketId: req.params.ticketId,
      staffUser: req.user,
    });
    res.status(200).json({
      success: true,
      message: 'Ticket is now being served.',
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

const completeTicket = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.ticketId)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.', data: null });
      return;
    }
    const ticket = await completeTicketService({
      ticketId: req.params.ticketId,
      staffUser: req.user,
    });
    res.status(200).json({
      success: true,
      message: 'Ticket completed successfully.',
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

export { getDepartmentQueue, getPublicQueueStatus, callNext, startTicket, completeTicket };
