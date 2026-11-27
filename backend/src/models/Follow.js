import mongoose from 'mongoose';
const schema = new mongoose.Schema({ follower: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, following: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true } }, { timestamps: true });
schema.index({ follower: 1, following: 1 }, { unique: true }); schema.index({ following: 1, createdAt: -1 });
schema.pre('validate', function () { if (String(this.follower) === String(this.following)) this.invalidate('following', 'You cannot follow yourself'); });
export default mongoose.model('Follow', schema);
