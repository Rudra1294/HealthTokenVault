import mongoose from 'mongoose';
import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import User from '../models/User.js';
import { emitCounterUpdated, emitQueueUpdated } from '../config/socket.js';

const validateAssignments = async ({ departmentId, assignedStaffId, excludeCounterId }) => {
  if (departmentId && !await Department.exists({ _id: departmentId })) {
    return { status: 404, message: 'Department not found.' };
  }

  if (assignedStaffId) {
    const staffUser = await User.findById(assignedStaffId).select('role');
    if (!staffUser) return { status: 404, message: 'Assigned staff user not found.' };
    if (staffUser.role !== 'STAFF') {
      return { status: 400, message: 'Only users with the STAFF role can be assigned to counters.' };
    }

    const existingCounter = await Counter.findOne({
      assignedStaffId,
      ...(excludeCounterId ? { _id: { $ne: excludeCounterId } } : {}),
    });
    if (existingCounter) {
      return { status: 400, message: 'This staff member is already assigned to a counter.' };
    }
  }

  return null;
};

const listCounters = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.departmentId) {
      if (!mongoose.isValidObjectId(req.query.departmentId)) {
        res.status(400).json({ success: false, message: 'Invalid department ID.', data: null });
        return;
      }
      filter.departmentId = req.query.departmentId;
    }

    const counters = await Counter.find(filter)
      .populate('departmentId', 'name code')
      .populate('assignedStaffId', 'name email role')
      .sort({ counterNumber: 1 });
    res.status(200).json({
      success: true,
      message: 'Counters retrieved successfully.',
      data: counters,
    });
  } catch (error) {
    next(error);
  }
};

const createCounter = async (req, res, next) => {
  try {
    const assignmentError = await validateAssignments(req.body);
    if (assignmentError) {
      res.status(assignmentError.status).json({
        success: false,
        message: assignmentError.message,
        data: null,
      });
      return;
    }

    const counter = await Counter.create(req.body);
    await counter.populate([
      { path: 'departmentId', select: 'name code' },
      { path: 'assignedStaffId', select: 'name email role' },
    ]);
    res.status(201).json({
      success: true,
      message: 'Counter created successfully.',
      data: counter,
    });
  } catch (error) {
    next(error);
  }
};

const updateCounter = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid counter ID.', data: null });
      return;
    }

    const currentCounter = await Counter.findById(req.params.id);
    if (!currentCounter) {
      res.status(404).json({ success: false, message: 'Counter not found.', data: null });
      return;
    }

    const assignmentError = await validateAssignments({
      departmentId: req.body.departmentId,
      assignedStaffId: req.body.assignedStaffId,
      excludeCounterId: currentCounter._id,
    });
    if (assignmentError) {
      res.status(assignmentError.status).json({
        success: false,
        message: assignmentError.message,
        data: null,
      });
      return;
    }

    Object.assign(currentCounter, req.body);
    await currentCounter.save();
    await currentCounter.populate([
      { path: 'departmentId', select: 'name code' },
      { path: 'assignedStaffId', select: 'name email role' },
    ]);
    const eventPayload = {
      eventType: 'COUNTER_UPDATED',
      departmentId: currentCounter.departmentId,
      ticketId: null,
      tokenNumber: null,
      status: null,
      counterId: currentCounter._id,
    };
    emitCounterUpdated(currentCounter.departmentId, currentCounter._id, eventPayload);
    emitQueueUpdated(currentCounter.departmentId, eventPayload);
    res.status(200).json({
      success: true,
      message: 'Counter updated successfully.',
      data: currentCounter,
    });
  } catch (error) {
    next(error);
  }
};

const updateAvailability = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid counter ID.', data: null });
      return;
    }

    const counter = await Counter.findById(req.params.id);
    if (!counter) {
      res.status(404).json({ success: false, message: 'Counter not found.', data: null });
      return;
    }

    if (req.user.role === 'STAFF' && counter.assignedStaffId?.toString() !== req.user._id.toString()) {
      res.status(403).json({
        success: false,
        message: 'You may only update availability for your assigned counter.',
        data: null,
      });
      return;
    }

    counter.isAvailable = req.body.isAvailable;
    await counter.save();
    const eventPayload = {
      eventType: 'COUNTER_AVAILABILITY_UPDATED',
      departmentId: counter.departmentId,
      ticketId: null,
      tokenNumber: null,
      status: null,
      counterId: counter._id,
    };
    emitCounterUpdated(counter.departmentId, counter._id, eventPayload);
    emitQueueUpdated(counter.departmentId, eventPayload);
    res.status(200).json({
      success: true,
      message: 'Counter availability updated successfully.',
      data: counter,
    });
  } catch (error) {
    next(error);
  }
};

export { listCounters, createCounter, updateCounter, updateAvailability };
