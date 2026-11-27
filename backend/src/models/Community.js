import mongoose from 'mongoose';

const communitySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '', maxlength: 300 },
  image: { type: String, default: '' },
  banner: { type: String, default: '' },
  rules: [{ type: String }],
  isPrivate: { type: Boolean, default: false },
  creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  moderators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  memberCount: { type: Number, default: 1 }
}, { timestamps: true });

communitySchema.index({ createdAt: -1 });

export default mongoose.model('Community', communitySchema);
