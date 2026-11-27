import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  username: { type: String, required: true, trim: true, lowercase: true, minlength: 3, maxlength: 24, match: /^[a-z0-9_]+$/ },
  email: { type: String, required: true, trim: true, lowercase: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user', immutable: true },
  bio: { type: String, maxlength: 160, default: '' },
  avatar: { type: String, default: '' },
  banner: { type: String, default: '' },
  location: { type: String, default: '', maxlength: 50 },
  website: { type: String, default: '', maxlength: 100 },
  dateOfBirth: { type: Date, default: null },
  isVerified: { type: Boolean, default: false },
  privateAccount: { type: Boolean, default: false },
  pinnedPost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
  emailVerified: { type: Boolean, default: true },
  emailVerificationToken: { type: String, select: false, default: null },
  passwordResetTokenHash: { type: String, select: false, default: null },
  passwordResetExpires: { type: Date, select: false, default: null },
  twoFactorEnabled: { type: Boolean, default: false },
  twoFactorSecret: { type: String, select: false, default: null },
  followersCount: { type: Number, default: 0 },
  followingCount: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  refreshTokenHash: { type: String, select: false, default: null },
}, {
  timestamps: true,
  toJSON: {
    transform(_doc, ret) {
      delete ret.password;
      delete ret.refreshTokenHash;
      delete ret.emailVerificationToken;
      delete ret.passwordResetTokenHash;
      delete ret.passwordResetExpires;
      delete ret.twoFactorSecret;
      delete ret.__v;
      return ret;
    }
  }
});

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ username: 1 }, { unique: true });

userSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

userSchema.methods.verifyPassword = function (value) {
  return bcrypt.compare(value, this.password);
};

export default mongoose.model('User', userSchema);
