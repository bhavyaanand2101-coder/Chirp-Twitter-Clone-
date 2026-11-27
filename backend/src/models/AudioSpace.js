import mongoose from 'mongoose';

const audioSpaceSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 100 },
  host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  coHosts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  speakers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  listeners: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  handRaises: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  status: { type: String, enum: ['live', 'ended'], default: 'live', index: true }
}, { timestamps: true, suppressReservedKeysWarning: true });

export default mongoose.model('AudioSpace', audioSpaceSchema);
