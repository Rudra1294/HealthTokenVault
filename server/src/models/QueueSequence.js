import mongoose from 'mongoose';

const queueSequenceSchema = new mongoose.Schema({
  departmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: true,
  },
  queueDate: {
    type: String,
    required: true,
  },
  lastSequence: {
    type: Number,
    default: 0,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

queueSequenceSchema.index({ departmentId: 1, queueDate: 1 }, { unique: true });

export default mongoose.model('QueueSequence', queueSequenceSchema);
