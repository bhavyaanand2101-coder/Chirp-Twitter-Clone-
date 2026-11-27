import mongoose from 'mongoose';
const schema = new mongoose.Schema({ post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true }, author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, content: { type: String, required: true, trim: true, minlength: 1, maxlength: 280 } }, { timestamps: true }); schema.index({ post: 1, createdAt: 1 });
export default mongoose.model('Reply', schema);
