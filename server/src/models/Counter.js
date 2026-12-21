import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  counterName: {
    type: String,
    required: true,
    trim: true,
  },
  counterNumber: {
    type: Number,
    required: true,
  },
  departmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: true,
  },
  assignedStaffId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  isAvailable: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

export default mongoose.model('Counter', counterSchema);
