import mongoose from 'mongoose';

const postSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  content: { type: String, default: '', trim: true, maxlength: 280 },
  hashtags: { type: [String], default: [], index: true },
  mentions: { type: [String], default: [], index: true },
  media: [{
    url: { type: String, required: true },
    type: { type: String, enum: ['image', 'video', 'gif'], default: 'image' },
    alt: { type: String, default: '' }
  }],
  parentPost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null, index: true },
  quotePost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null, index: true },
  poll: { type: mongoose.Schema.Types.ObjectId, ref: 'Poll', default: null },
  community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', default: null, index: true },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  replies: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Reply' }],
  repostCount: { type: Number, default: 0 },
  quoteCount: { type: Number, default: 0 },
  viewsCount: { type: Number, default: 0 },
  pinned: { type: Boolean, default: false },
  isRemoved: { type: Boolean, default: false }
}, { timestamps: true });

postSchema.index({ createdAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ hashtags: 1, createdAt: -1 });
postSchema.index({ community: 1, createdAt: -1 });

export default mongoose.model('Post', postSchema);
