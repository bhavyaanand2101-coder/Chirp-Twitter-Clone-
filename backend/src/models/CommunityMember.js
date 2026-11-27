import mongoose from 'mongoose';

const communityMemberSchema = new mongoose.Schema({
  community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ['admin', 'moderator', 'member'], default: 'member' },
  status: { type: String, enum: ['active', 'pending'], default: 'active' }
}, { timestamps: true });

communityMemberSchema.index({ community: 1, user: 1 }, { unique: true });

export default mongoose.model('CommunityMember', communityMemberSchema);
