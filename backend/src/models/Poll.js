import mongoose from 'mongoose';

const pollSchema = new mongoose.Schema({
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true, index: true },
  options: [{
    text: { type: String, required: true, trim: true, maxlength: 80 },
    votesCount: { type: Number, default: 0 }
  }],
  expiresAt: { type: Date, required: true },
  totalVotes: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model('Poll', pollSchema);
