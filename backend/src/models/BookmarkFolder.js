import mongoose from 'mongoose';

const bookmarkFolderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 50 }
}, { timestamps: true });

bookmarkFolderSchema.index({ user: 1, name: 1 }, { unique: true });

export default mongoose.model('BookmarkFolder', bookmarkFolderSchema);
