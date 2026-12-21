import mongoose from 'mongoose';

const queueEventSchema = new mongoose.Schema({
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true,
  },
  eventType: {
    type: String,
    required: true,
  },
  previousStatus: String,
  newStatus: String,
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  counterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Counter',
  },
  remarks: String,
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('QueueEvent', queueEventSchema);
