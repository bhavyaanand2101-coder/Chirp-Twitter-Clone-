import mongoose from 'mongoose';

const userSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  refreshTokenHash: { type: String, required: true, select: false },
  userAgent: { type: String, default: 'Unknown' },
  ipAddress: { type: String, default: '127.0.0.1' },
  deviceInfo: { type: String, default: 'Desktop' },
  isValid: { type: Boolean, default: true, index: true },
  lastActive: { type: Date, default: Date.now }
}, { timestamps: true });

userSessionSchema.index({ user: 1, isValid: 1 });
userSessionSchema.index({ createdAt: -1 });

export default mongoose.model('UserSession', userSessionSchema);
