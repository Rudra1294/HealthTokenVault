import mongoose from 'mongoose';

const ticketSchema = new mongoose.Schema({
  tokenNumber: {
    type: String,
    required: true,
  },
  sequenceNumber: {
    type: Number,
    required: true,
  },
  queueDate: {
    type: String,
    required: true,
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  patientName: {
    type: String,
    required: true,
    trim: true,
  },
  patientPhone: String,
  departmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: true,
  },
  counterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Counter',
    default: null,
  },
  entryMethod: {
    type: String,
    enum: ['ONLINE', 'RECEPTION', 'KIOSK'],
    required: true,
  },
  status: {
    type: String,
    enum: ['WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'RECALLED'],
    default: 'WAITING',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  calledAt: Date,
  servingAt: Date,
  completedAt: Date,
  estimatedWaitMinutes: Number,
});

ticketSchema.index({ departmentId: 1, queueDate: 1, status: 1, sequenceNumber: 1 });
ticketSchema.index(
  { departmentId: 1, queueDate: 1, sequenceNumber: 1 },
  { unique: true },
);

export default mongoose.model('Ticket', ticketSchema);
