import mongoose from 'mongoose';

const departmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
  },
  description: {
    type: String,
    trim: true,
  },
  averageServiceTime: {
    type: Number,
    default: 10,
  },
  noShowGraceMinutes: {
    type: Number,
    default: 2,
    min: 0,
    max: 60,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  acceptingTokens: {
    type: Boolean,
    default: true,
  },
  openingTime: String,
  closingTime: String,
}, {
  timestamps: { createdAt: true, updatedAt: false },
});

export default mongoose.model('Department', departmentSchema);
