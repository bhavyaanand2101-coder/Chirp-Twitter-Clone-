import mongoose from 'mongoose';
const schema = new mongoose.Schema({ admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, action: { type: String, required: true }, targetType: { type: String, required: true }, targetId: { type: mongoose.Schema.Types.ObjectId, required: true }, metadata: { type: mongoose.Schema.Types.Mixed, default: {} } }, { timestamps: true }); schema.index({ createdAt: -1 });
export default mongoose.model('AdminAuditLog', schema);
