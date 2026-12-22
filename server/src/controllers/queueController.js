import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';
import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import {
  callNextPatient,
  startServing,
  completeTicket as completeTicketService,
  markNoShow,
} from '../services/queueService.js';
import { getTodayQueueDate } from '../services/tokenService.js';

const getDepartmentQueue = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.departmentId)) {
      res.status(400).json({ success: false, message: 'Invalid department ID.', data: null });
      return;
    }
    const department = await Department.findById(req.params.departmentId).lean();
    if (!department) {
      res.status(404).json({ success: false, message: 'Department not found.', data: null });
      return;
    }

    const queueDate = getTodayQueueDate();
    const tickets = await Ticket.find({
      departmentId: req.params.departmentId,
      queueDate,
    })
      .populate('departmentId', 'name code noShowGraceMinutes')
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
    const department = await Department.findById(req.params.departmentId).lean();
    if (!department) {
      res.status(404).json({ success: false, message: 'Department not found.', data: null });
      return;
    }

    const queueDate = getTodayQueueDate();
    const [activeTickets, calledTickets, completedTickets, activeCounters] = await Promise.all([
      Ticket.find({
        departmentId: req.params.departmentId,
        queueDate,
        status: { $in: ['CALLED', 'RECALLED', 'SERVING'] },
      })
        .select('tokenNumber status calledAt servingAt counterId')
        .populate('counterId', 'counterName counterNumber')
        .sort({ calledAt: -1, servingAt: -1 })
        .lean(),
      Ticket.find({
        departmentId: req.params.departmentId,
        queueDate,
        status: 'CALLED',
      })
        .select('tokenNumber status calledAt completedAt counterId')
        .populate('counterId', 'counterName counterNumber')
        .sort({ calledAt: -1 })
        .limit(5)
        .lean(),
      Ticket.find({
        departmentId: req.params.departmentId,
        queueDate,
        status: 'COMPLETED',
      })
        .select('tokenNumber status calledAt completedAt counterId')
        .populate('counterId', 'counterName counterNumber')
        .sort({ completedAt: -1 })
        .limit(5)
        .lean(),
      Counter.countDocuments({
        departmentId: req.params.departmentId,
        isActive: true,
        isAvailable: true,
      }),
    ]);
    const recentlyCalled = [...calledTickets, ...completedTickets]
      .sort((a, b) => (
        new Date(b.completedAt || b.calledAt || 0) - new Date(a.completedAt || a.calledAt || 0)
      ))
      .slice(0, 5);
    const waitingCount = await Ticket.countDocuments({
      departmentId: req.params.departmentId,
      queueDate,
      status: 'WAITING',
    });
    const estimatedWaitMinutes = Math.round(
      (waitingCount * department.averageServiceTime) / Math.max(activeCounters, 1),
    );

    const nowServing = activeTickets.map((ticket) => ({
      tokenNumber: ticket.tokenNumber,
      status: ticket.status,
      calledAt: ticket.calledAt || null,
      servingAt: ticket.servingAt || null,
      counter: ticket.counterId ? {
        counterName: ticket.counterId.counterName,
        counterNumber: ticket.counterId.counterNumber,
      } : null,
    }));
    const recentlyCalledSafe = recentlyCalled.map((ticket) => ({
      tokenNumber: ticket.tokenNumber,
      status: ticket.status,
      counter: ticket.counterId ? {
        counterName: ticket.counterId.counterName,
        counterNumber: ticket.counterId.counterNumber,
      } : null,
      calledAt: ticket.calledAt || null,
    }));

    res.status(200).json({
      success: true,
      message: 'Public queue status retrieved successfully.',
      data: {
        department: {
          _id: department._id,
          name: department.name,
          code: department.code,
          isActive: department.isActive,
          acceptingTokens: department.acceptingTokens,
          averageServiceTime: department.averageServiceTime,
          noShowGraceMinutes: department.noShowGraceMinutes ?? 2,
        },
        nowServing,
        recentlyCalled: recentlyCalledSafe,
        waitingCount,
        activeCounters,
        estimatedWaitMinutes,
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

const noShowTicket = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.ticketId)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.', data: null });
      return;
    }
    const ticket = await markNoShow({
      ticketId: req.params.ticketId,
      staffUser: req.user,
      remarks: req.body.remarks,
    });
    res.status(200).json({
      success: true,
      message: 'Ticket marked as no-show successfully.',
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

export { getDepartmentQueue, getPublicQueueStatus, callNext, startTicket, completeTicket, noShowTicket };
