import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import Ticket from '../models/Ticket.js';

const getMyNotifications = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      res.status(401).json({ success: false, message: 'Authentication required.', data: null });
      return;
    }
    const notifications = await Notification.find({
      patientId: userId,
      channel: 'IN_APP',
    })
      .populate('ticketId', 'tokenNumber status')
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({
      success: true,
      message: 'Notifications retrieved successfully.',
      data: notifications,
    });
  } catch (error) {
    next(error);
  }
};

const getTicketNotifications = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.ticketId)) {
      res.status(400).json({ success: false, message: 'Invalid ticket ID.', data: null });
      return;
    }
    const ticket = await Ticket.findById(req.params.ticketId).select('_id patientId');
    if (!ticket) {
      res.status(404).json({ success: false, message: 'Ticket not found.', data: null });
      return;
    }
    if (req.user.role === 'PATIENT') {
      const userId = req.user?._id || req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Authentication required.', data: null });
        return;
      }
      if (!ticket.patientId || ticket.patientId.toString() !== userId.toString()) {
        res.status(403).json({
          success: false,
          message: 'You do not have permission to view notifications for this ticket.',
          data: null,
        });
        return;
      }
    }

    const notifications = await Notification.find({
      ticketId: ticket._id,
      channel: 'IN_APP',
    })
      .populate('ticketId', 'tokenNumber status')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: 'Ticket notifications retrieved successfully.',
      data: notifications,
    });
  } catch (error) {
    next(error);
  }
};

export { getMyNotifications, getTicketNotifications };
