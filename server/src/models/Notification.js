import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  type: {
    type: String,
    enum: ['TOKEN_GENERATED', 'TURN_APPROACHING', 'TOKEN_CALLED', 'TOKEN_COMPLETED', 'TOKEN_CANCELLED'],
  },
  channel: {
    type: String,
    enum: ['IN_APP', 'BROWSER', 'SMS'],
  },
  message: String,
  deliveryStatus: String,
  sentAt: Date,
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('Notification', notificationSchema);
