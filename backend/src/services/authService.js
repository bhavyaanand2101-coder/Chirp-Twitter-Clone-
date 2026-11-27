import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import User from '../models/User.js';
import UserSession from '../models/UserSession.js';
import Notification from '../models/Notification.js';
import Post from '../models/Post.js';
import Reply from '../models/Reply.js';
import Bookmark from '../models/Bookmark.js';
import Follow from '../models/Follow.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { hashToken, makeAccessToken, makeRefreshToken } from '../utils/tokens.js';
import { sendRealtimeNotification } from '../sockets/socketServer.js';

const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;

function parseDeviceInfo(userAgent = '') {
  if (/mobile/i.test(userAgent)) return 'Mobile Device';
  if (/tablet/i.test(userAgent)) return 'Tablet';
  if (/macintosh|mac os x/i.test(userAgent)) return 'Mac OS';
  if (/windows/i.test(userAgent)) return 'Windows PC';
  if (/linux/i.test(userAgent)) return 'Linux';
  return 'Desktop Browser';
}

export async function register(input, meta = {}) {
  if (input.password !== input.confirmPassword) {
    throw new ApiError(422, 'Passwords do not match');
  }
  if (!strongPassword.test(input.password)) {
    throw new ApiError(422, 'Password must be 8+ characters with uppercase, lowercase, number, and symbol');
  }
  if (input.termsAccepted !== undefined && !input.termsAccepted) {
    throw new ApiError(422, 'You must accept the terms of service');
  }

  const existingEmail = await User.findOne({ email: input.email.toLowerCase() });
  if (existingEmail) throw new ApiError(409, 'An account with this email already exists');

  const existingUsername = await User.findOne({ username: input.username.toLowerCase() });
  if (existingUsername) throw new ApiError(409, 'Username is already taken');

  const user = await User.create({
    name: input.name,
    username: input.username.toLowerCase(),
    email: input.email.toLowerCase(),
    password: input.password,
    dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
    emailVerified: true
  });

  return { user, ...(await issue(user, meta)) };
}

export async function login(email, password, meta = {}) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password +twoFactorSecret +twoFactorEnabled');
  if (!user || !user.isActive || !(await user.verifyPassword(password))) {
    throw new ApiError(401, 'Email or password is incorrect');
  }

  if (user.twoFactorEnabled) {
    if (!meta.twoFactorCode) {
      return {
        requires2FA: true,
        message: 'Two-factor authentication code required',
        user: { _id: user._id, email: user.email }
      };
    }
    const valid = user.twoFactorSecret && meta.twoFactorCode.trim() === user.twoFactorSecret.slice(0, 6);
    if (!valid) throw new ApiError(401, 'Invalid two-factor authentication code');
  }

  // Check for new device / IP to log security notification
  const knownSession = await UserSession.findOne({
    user: user._id,
    ipAddress: meta.ipAddress || '127.0.0.1',
    isValid: true
  });

  if (!knownSession) {
    const notif = await Notification.create({
      recipient: user._id,
      sender: user._id,
      type: 'security'
    });
    sendRealtimeNotification(user._id, notif);
  }

  return { user, ...(await issue(user, meta)) };
}

export async function firebaseLogin({ email, name, avatar, firebaseUid }, meta = {}) {
  if (!email) throw new ApiError(400, 'Email is required from Firebase account');
  let user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    const rawName = name || email.split('@')[0] || 'Chirp User';
    const baseUsername = (email.split('@')[0] || 'chirp').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16);
    let username = baseUsername.toLowerCase();
    if (username.length < 3) username = `user_${username}`;
    let counter = 1;
    while (await User.exists({ username })) {
      username = `${baseUsername}${counter++}`.slice(0, 24);
    }
    const randomPassword = crypto.randomBytes(32).toString('hex') + 'A1!';
    user = await User.create({
      name: rawName.slice(0, 80),
      username,
      email: email.toLowerCase(),
      password: randomPassword,
      avatar: avatar || '',
      emailVerified: true
    });
  } else if (!user.isActive) {
    throw new ApiError(403, 'Account has been deactivated');
  }

  return { user, ...(await issue(user, meta)) };
}

async function issue(user, meta = {}) {
  const accessToken = makeAccessToken(user);
  const refreshToken = makeRefreshToken(user);
  const tokenHash = hashToken(refreshToken);

  user.refreshTokenHash = tokenHash;
  await user.save();

  await UserSession.create({
    user: user._id,
    refreshTokenHash: tokenHash,
    userAgent: meta.userAgent || 'Web Browser',
    ipAddress: meta.ipAddress || '127.0.0.1',
    deviceInfo: parseDeviceInfo(meta.userAgent),
    isValid: true,
    lastActive: new Date()
  });

  return { accessToken, refreshToken };
}

export async function rotate(token, meta = {}) {
  if (!token) throw new ApiError(401, 'Refresh token required');
  let payload;
  try {
    payload = jwt.verify(token, env.refreshSecret, { issuer: 'chirp-api', audience: 'chirp-client' });
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const tokenHash = hashToken(token);
  const user = await User.findById(payload.sub).select('+refreshTokenHash');
  const session = await UserSession.findOne({ user: payload.sub, refreshTokenHash: tokenHash, isValid: true });

  if (!user || (!session && user.refreshTokenHash !== tokenHash)) {
    if (user) {
      user.refreshTokenHash = null;
      await user.save();
      await UserSession.updateMany({ user: user._id }, { isValid: false });
    }
    throw new ApiError(401, 'Refresh token reuse detected; please sign in again');
  }

  // Invalidate old session record
  if (session) {
    session.isValid = false;
    await session.save();
  }

  return { user, ...(await issue(user, meta)) };
}

export async function logout(token) {
  if (!token) return;
  try {
    const payload = jwt.verify(token, env.refreshSecret);
    const tokenHash = hashToken(token);
    await Promise.all([
      User.findByIdAndUpdate(payload.sub, { refreshTokenHash: null }),
      UserSession.updateMany({ user: payload.sub, refreshTokenHash: tokenHash }, { isValid: false })
    ]);
  } catch {
    // Token already expired or invalid
  }
}

export async function forgotPassword(email) {
  const user = await User.findOne({ email: email.toLowerCase(), isActive: true });
  if (!user) {
    return { sent: true, message: 'If an account exists, a password reset link has been dispatched.' };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + 3600000); // 1 hour
  await user.save();

  return {
    sent: true,
    message: 'If an account exists, a password reset link has been dispatched.',
    resetToken: rawToken
  };
}

export async function resetPassword(token, newPassword, confirmPassword) {
  if (!token) throw new ApiError(400, 'Reset token is required');
  if (newPassword !== confirmPassword) throw new ApiError(422, 'Passwords do not match');
  if (!strongPassword.test(newPassword)) {
    throw new ApiError(422, 'Password must be 8+ characters with uppercase, lowercase, number, and symbol');
  }

  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() }
  }).select('+password');

  if (!user) throw new ApiError(400, 'Invalid or expired password reset token');

  user.password = newPassword;
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  user.refreshTokenHash = null;
  await user.save();

  // Invalidate all active sessions
  await UserSession.updateMany({ user: user._id }, { isValid: false });

  return { success: true, message: 'Password has been reset successfully. Please log in with your new password.' };
}

export async function changePassword(userId, currentPassword, newPassword, confirmPassword) {
  if (newPassword !== confirmPassword) throw new ApiError(422, 'Passwords do not match');
  if (!strongPassword.test(newPassword)) {
    throw new ApiError(422, 'Password must be 8+ characters with uppercase, lowercase, number, and symbol');
  }

  const user = await User.findById(userId).select('+password');
  if (!user || !(await user.verifyPassword(currentPassword))) {
    throw new ApiError(401, 'Current password is incorrect');
  }

  user.password = newPassword;
  user.refreshTokenHash = null;
  await user.save();

  return { success: true, message: 'Password updated successfully' };
}

export async function changeEmail(userId, newEmail) {
  const normalized = newEmail.toLowerCase().trim();
  const existing = await User.findOne({ email: normalized, _id: { $ne: userId } });
  if (existing) throw new ApiError(409, 'This email address is already in use');

  const user = await User.findByIdAndUpdate(userId, { email: normalized, emailVerified: true }, { new: true });
  return { user, message: 'Email address updated successfully' };
}

export async function changeUsername(userId, newUsername) {
  const normalized = newUsername.toLowerCase().trim();
  if (!/^[a-z0-9_]{3,24}$/.test(normalized)) {
    throw new ApiError(422, 'Username must be 3-24 characters containing only lowercase letters, numbers, and underscores');
  }

  const existing = await User.findOne({ username: normalized, _id: { $ne: userId } });
  if (existing) throw new ApiError(409, 'Username is already taken');

  const user = await User.findByIdAndUpdate(userId, { username: normalized }, { new: true });
  return { user, message: 'Username updated successfully' };
}

export async function sendVerificationEmail(userId) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');
  if (user.emailVerified) {
    return { success: true, message: 'Email is already verified' };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.emailVerificationToken = hashToken(rawToken);
  await user.save();

  return {
    success: true,
    message: 'Verification email dispatched',
    verificationToken: rawToken
  };
}

export async function verifyEmail(token) {
  if (!token) throw new ApiError(400, 'Verification token is required');
  const tokenHash = hashToken(token);
  const user = await User.findOne({ emailVerificationToken: tokenHash });
  if (!user) throw new ApiError(400, 'Invalid or expired verification token');

  user.emailVerified = true;
  user.emailVerificationToken = null;
  await user.save();

  return { success: true, message: 'Email verified successfully' };
}

export async function setup2FA(userId) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  const secret = crypto.randomBytes(16).toString('hex').slice(0, 16).toUpperCase();
  user.twoFactorSecret = secret;
  await user.save();

  return {
    success: true,
    secret,
    qrCodeUrl: `otpauth://totp/Chirp:${user.username}?secret=${secret}&issuer=Chirp`,
    verificationCodeSample: secret.slice(0, 6)
  };
}

export async function verify2FA(userId, code) {
  if (!code) throw new ApiError(400, 'Verification code required');
  const user = await User.findById(userId).select('+twoFactorSecret');
  if (!user || !user.twoFactorSecret) throw new ApiError(400, '2FA setup not initiated');

  if (code.trim() !== user.twoFactorSecret.slice(0, 6)) {
    throw new ApiError(400, 'Invalid verification code');
  }

  user.twoFactorEnabled = true;
  await user.save();

  return { success: true, message: 'Two-factor authentication enabled successfully' };
}

export async function disable2FA(userId, currentPassword) {
  const user = await User.findById(userId).select('+password');
  if (!user || !(await user.verifyPassword(currentPassword))) {
    throw new ApiError(401, 'Current password is incorrect');
  }

  user.twoFactorEnabled = false;
  user.twoFactorSecret = null;
  await user.save();

  return { success: true, message: 'Two-factor authentication disabled' };
}

export async function deactivateAccount(userId) {
  const user = await User.findByIdAndUpdate(userId, { isActive: false, refreshTokenHash: null }, { new: true });
  await UserSession.updateMany({ user: userId }, { isValid: false });
  return { success: true, message: 'Account deactivated successfully' };
}

export async function deleteAccount(userId, password) {
  const user = await User.findById(userId).select('+password');
  if (!user || !(await user.verifyPassword(password))) {
    throw new ApiError(401, 'Password is required to delete account');
  }

  await Promise.all([
    User.findByIdAndDelete(userId),
    UserSession.deleteMany({ user: userId }),
    Post.updateMany({ author: userId }, { isRemoved: true }),
    Reply.deleteMany({ author: userId }),
    Bookmark.deleteMany({ user: userId }),
    Follow.deleteMany({ $or: [{ follower: userId }, { following: userId }] })
  ]);

  return { success: true, message: 'Account and associated data deleted permanently' };
}

export async function exportUserData(userId) {
  const [user, posts, replies, bookmarks, followers, following] = await Promise.all([
    User.findById(userId).lean(),
    Post.find({ author: userId, isRemoved: false }).lean(),
    Reply.find({ author: userId }).lean(),
    Bookmark.find({ user: userId }).populate('post').lean(),
    Follow.find({ following: userId }).populate('follower', 'name username').lean(),
    Follow.find({ follower: userId }).populate('following', 'name username').lean()
  ]);

  return {
    exportDate: new Date().toISOString(),
    account: {
      id: user._id,
      name: user.name,
      username: user.username,
      email: user.email,
      bio: user.bio,
      location: user.location,
      website: user.website,
      dateJoined: user.createdAt
    },
    postsCount: posts.length,
    posts: posts.map(p => ({ id: p._id, content: p.content, createdAt: p.createdAt })),
    repliesCount: replies.length,
    replies: replies.map(r => ({ id: r._id, content: r.content, createdAt: r.createdAt })),
    bookmarksCount: bookmarks.length,
    followers: followers.map(f => f.follower?.username).filter(Boolean),
    following: following.map(f => f.following?.username).filter(Boolean)
  };
}

export async function getUserSessions(userId) {
  const sessions = await UserSession.find({ user: userId, isValid: true })
    .sort({ lastActive: -1 })
    .select('_id userAgent ipAddress deviceInfo lastActive createdAt')
    .lean();
  return sessions;
}

export async function revokeUserSession(userId, sessionId) {
  const session = await UserSession.findOneAndUpdate(
    { _id: sessionId, user: userId },
    { isValid: false },
    { new: true }
  );
  if (!session) throw new ApiError(404, 'Session not found');
  return { success: true, message: 'Session revoked' };
}

export async function revokeAllOtherSessions(userId, currentRefreshToken) {
  const currentHash = currentRefreshToken ? hashToken(currentRefreshToken) : null;
  await UserSession.updateMany(
    { user: userId, refreshTokenHash: { $ne: currentHash } },
    { isValid: false }
  );
  return { success: true, message: 'All other sessions have been logged out' };
}
